import * as admin from "firebase-admin";
import { getFirestore, Timestamp, FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2/options";

admin.initializeApp();
setGlobalOptions({ region: "southamerica-east1", memory: "256MiB" });

const db = getFirestore();

type Sexo = "M" | "F" | null;

type Persona = {
  dni: string;
  apellido?: string | null;
  nombres?: string | null;
  sexo?: Sexo;
  fechaNacimiento?: string | null; // dd-mm-yyyy
  fechaEmision?: string | null;    // dd-mm-yyyy
  fechaVencimiento?: string | null;// dd-mm-yyyy
  ejemplar?: string | null;
  rango?: string | null;
};

type RegistrarPayload = {
  dni: string;
  sitio: string;
  tz: string;
  origen?: string;
  persona?: Persona;
};

type RegistrarResponse = {
  ok: boolean;
  ignoredByDebounce?: boolean;
  tipo?: "registro" | "entrada" | "salida";
  sitio?: string;
  tz?: string;
};

// =============== registrarMovimiento =================
export const registrarMovimiento = onCall<RegistrarPayload>(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Auth requerida");

  const data = req.data;
  if (!data || typeof data !== "object") {
    throw new HttpsError("invalid-argument", "Payload inválido");
  }

  const dni = String(data.dni ?? "").replace(/\D/g, "");
  const sitio = String(data.sitio ?? "").trim();
  const tz = String(data.tz ?? "").trim() || "America/Argentina/Buenos_Aires";
  const origen = String(data.origen ?? "lector_usb");
  if (!dni || !sitio) throw new HttpsError("invalid-argument", "dni y sitio son obligatorios");

  const now = Timestamp.now();
  const operadorId = req.auth.uid;

  const personaRef = db.collection("personas").doc(dni);
  const personaSnap = await personaRef.get();
  const personaData = personaSnap.exists ? (personaSnap.data() as any) : null;

  const lastTipo: string | null = personaData?.ultimoTipo ?? null;
  const lastTs: Timestamp | null = personaData?.ultimoTs ?? null;

  // debounce 5s
  if (lastTs && now.toMillis() - lastTs.toMillis() < 5000) {
    return { ok: true, ignoredByDebounce: true } satisfies RegistrarResponse;
  }

  const newTipo: "entrada" | "salida" | "registro" =
    lastTipo === "entrada"
      ? "salida"
      : lastTipo === "salida"
      ? "entrada"
      : personaSnap.exists
      ? "entrada"
      : "registro";

  // guardar movimiento
  await db.collection("movimientos").doc().set({
    dni,
    sitio,
    tipo: newTipo,
    tz,
    origen,
    ts: now.toMillis(),
    operadorId,
  });

  // upsert persona
  const personaUp: any = {
    dni,
    ultimoTipo: newTipo,
    ultimoTs: now,
    actualizadoEn: now,
  };
  if (!personaSnap.exists) personaUp.creadoAt = now;

  if (data.persona) {
    const p = data.persona;
    const keys = [
      "apellido",
      "nombres",
      "sexo",
      "fechaNacimiento",
      "fechaEmision",
      "fechaVencimiento",
      "ejemplar",
      "rango",
    ] as const;
    for (const k of keys) {
      if (k in p) personaUp[k] = (p as any)[k] ?? null;
    }
  }

  await personaRef.set(personaUp, { merge: true });

  return { ok: true, tipo: newTipo, sitio, tz } satisfies RegistrarResponse;
});

// =============== statsResumen =================
export const statsResumen = onCall<{ date?: string }>(async (req) => {
  const base = req.data?.date ? new Date(req.data.date) : new Date();
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate()).getTime();
  const end = start + 24 * 60 * 60 * 1000;

  const snap = await db
    .collection("movimientos")
    .where("ts", ">=", start)
    .where("ts", "<", end)
    .get();

  let total = 0,
    entradas = 0,
    salidas = 0;
  snap.forEach((d) => {
    total++;
    const t = d.get("tipo");
    if (t === "entrada") entradas++;
    else if (t === "salida") salidas++;
  });

  return { totalMovimientosHoy: total, entradasHoy: entradas, salidasHoy: salidas };
});

// =============== reporteHoras =================
export const reporteHoras = onCall<{ month: string; dni?: string | null }>(async (req) => {
  const month = req.data?.month ?? "";
  const dniFilter = (req.data?.dni ?? "").toString().replace(/\D/g, "") || null;

  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new HttpsError("invalid-argument", "month (YYYY-MM) es requerido");
  }
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1).getTime();
  const end = new Date(y, m, 1).getTime();

  let q = db.collection("movimientos").where("ts", ">=", start).where("ts", "<", end);
  if (dniFilter) q = q.where("dni", "==", dniFilter);

  const snap = await q.get();

  type Mov = { dni: string; ts: number; tipo: string };
  const porDni = new Map<string, Mov[]>();

  snap.forEach((d) => {
    const r = d.data() as Mov;
    const arr = porDni.get(r.dni) ?? [];
    arr.push({ dni: r.dni, ts: r.ts, tipo: r.tipo });
    porDni.set(r.dni, arr);
  });

  const MAX_SHIFT_MS = 14 * 60 * 60 * 1000; // cap por turno
  const out: Array<{ dni: string; nombre: string | null; rango: string | null; horas: number; pares: number }> = [];

  for (const [dniKey, movs] of Array.from(porDni.entries())) {
    movs.sort((a, b) => a.ts - b.ts);

    let open: number | null = null;
    let total = 0;
    let pares = 0;

    for (const m of movs) {
      if (m.tipo === "entrada" || m.tipo === "registro") {
        if (open === null) open = m.ts;
      } else if (m.tipo === "salida") {
        if (open != null) {
          const cap = Math.min(m.ts - open, MAX_SHIFT_MS);
          total += Math.max(0, cap);
          open = null;
          pares++;
        }
      }
    }

    if (open != null) {
      const cap = Math.min(end - open, MAX_SHIFT_MS);
      if (cap > 0) {
        total += cap;
        pares++;
      }
    }

    const perSnap = await db.collection("personas").doc(dniKey).get();
    const per = perSnap.exists ? perSnap.data()! : {};
    const nombre = [per.nombres, per.apellido].filter(Boolean).join(" ") || null;

    out.push({
      dni: dniKey,
      nombre,
      rango: (per as any).rango ?? null,
      horas: +(total / (1000 * 60 * 60)).toFixed(2),
      pares,
    });
  }

  return out;
});

// =============== setPersona =================
export const setPersona = onCall<{ dni: string; rango?: string | null; apellido?: string | null; nombres?: string | null }>(
  async (req) => {
    const dni = String(req.data?.dni ?? "").replace(/\D/g, "");
    if (!dni) throw new HttpsError("invalid-argument", "dni requerido");

    const now = Timestamp.now();
    const up: any = { dni, actualizadoEn: now };
    ["rango", "apellido", "nombres"].forEach((k) => {
      if (k in (req.data ?? {})) up[k] = (req.data as any)[k];
    });

    await db.collection("personas").doc(dni).set(
      {
        creadoAt: FieldValue.serverTimestamp(),
        ...up,
      },
      { merge: true }
    );

    return { ok: true };
  }
);

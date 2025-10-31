"use client";

import { useEffect, useMemo, useState, Fragment } from "react";
import {
  collection,
  getDocs,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import {
  db,
  ensureAnonAuth,
  reporteHorasFn,
  type ReporteHorasItem,
} from "@/lib/firebase";
import {
  firstDayOfMonthKey,
  monthRange,
  toHHMMfromMs,
  normalizeToMs,
  localDateKey,
  fmtDateLocal,
} from "@/lib/time";
import { exportToCSV } from "@/lib/csv";
import { useAuth } from "@/lib/auth";

/* ---------------- ayuda access control temporal ---------------- */
function useRoleGuardTemp(allowedRoles: string[]) {
  const { role, loading } = useAuth();
  return { allowed: true, role, loading };
}

/* ---------------- tipos internos (idénticos a los tuyos) ---------------- */
type Mov = {
  dni: string;
  tipo: "entrada" | "salida" | "registro";
  ts: { seconds: number; nanoseconds: number } | Date;
  sitio?: string | null;
};

type DailyItem = {
  dateKey: string;
  display: string;
  ms: number;
  pares: number;
};

function tsToDate(ts: Mov["ts"]): Date {
  if (ts instanceof Date) return ts;
  return new Date(
    ts.seconds * 1000 + Math.floor(ts.nanoseconds / 1e6)
  );
}

type DetailRange = "hoy" | "semana" | "mes";

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}
function endOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
function startOfWeek(d: Date) {
  const wd = d.getDay(); // 0 dom
  const diff = (wd + 6) % 7; // lunes=0
  const base = new Date(d);
  base.setDate(d.getDate() - diff);
  return startOfDay(base);
}
function clamp(date: Date, min: Date, max: Date) {
  return new Date(
    Math.min(
      Math.max(date.getTime(), min.getTime()),
      max.getTime()
    )
  );
}
function detailRangeFor(monthKey: string, mode: DetailRange) {
  const { start, end } = monthRange(monthKey); // [inicioMes, inicioMes+1)
  const today = new Date();

  if (mode === "hoy") {
    const a = clamp(startOfDay(today), start, new Date(end.getTime() - 1));
    const b = clamp(endOfDay(today), start, new Date(end.getTime() - 1));
    return { start: a, end: b, label: "Hoy" };
  }
  if (mode === "semana") {
    const s = clamp(startOfWeek(today), start, new Date(end.getTime() - 1));
    const e = clamp(
      endOfDay(
        new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6)
      ),
      start,
      new Date(end.getTime() - 1)
    );
    return { start: s, end: e, label: "Semana" };
  }
  return { start, end: new Date(end.getTime() - 1), label: "Mes" };
}

async function fetchDailyForDni(
  dni: string,
  monthKey: string
): Promise<DailyItem[]> {
  const { start, end } = monthRange(monthKey);

  try {
    const qRef = query(
      collection(db, "movimientos"),
      where("dni", "==", dni),
      where("ts", ">=", start),
      where("ts", "<", end),
      orderBy("ts", "asc")
    );
    const snap = await getDocs(qRef);
    return computeDaily(
      snap.docs.map((d) => d.data() as Mov),
      start,
      end
    );
  } catch {
    // fallback
    const qRef2 = query(
      collection(db, "movimientos"),
      where("dni", "==", dni)
    );
    const snap2 = await getDocs(qRef2);
    const list = snap2.docs.map((d) => d.data() as Mov);
    list.sort(
      (a, b) => tsToDate(a.ts).getTime() - tsToDate(b.ts).getTime()
    );
    const inMonth = list.filter((m) => {
      const t = tsToDate(m.ts).getTime();
      return t >= start.getTime() && t < end.getTime();
    });
    return computeDaily(inMonth, start, end);
  }
}

function computeDaily(
  movs: Mov[],
  start: Date,
  end: Date
): DailyItem[] {
  let open: Date | null = null;
  const byDay = new Map<string, { ms: number; pares: number }>();

  function addSpan(a: Date, b: Date) {
    let s = new Date(a.getTime());
    const limit = new Date(Math.min(b.getTime(), end.getTime()));
    while (s.getTime() < limit.getTime()) {
      const nextMidnight = new Date(
        s.getFullYear(),
        s.getMonth(),
        s.getDate() + 1,
        0,
        0,
        0,
        0
      );
      const segEnd = new Date(
        Math.min(limit.getTime(), nextMidnight.getTime())
      );
      const delta = Math.max(0, segEnd.getTime() - s.getTime());
      const key = localDateKey(s);
      const cur = byDay.get(key) || { ms: 0, pares: 0 };
      cur.ms += delta;
      byDay.set(key, cur);
      s = segEnd;
    }
  }

  for (const m of movs) {
    const t = tsToDate(m.ts);
    if ((m.tipo === "entrada" || m.tipo === "registro") && !open) {
      open = t;
    } else if (m.tipo === "salida" && open) {
      addSpan(open, t);
      const outKey = localDateKey(t);
      const cur = byDay.get(outKey) || { ms: 0, pares: 0 };
      cur.pares += 1;
      byDay.set(outKey, cur);
      open = null;
    }
  }
  if (open) {
    addSpan(open, end);
    const lastKey = localDateKey(new Date(end.getTime() - 1));
    const cur = byDay.get(lastKey) || { ms: 0, pares: 0 };
    cur.pares += 1;
    byDay.set(lastKey, cur);
  }

  return Array.from(byDay.entries())
    .map(([dateKey, v]) => ({
      dateKey,
      display: fmtDateLocal(new Date(dateKey)),
      ms: v.ms,
      pares: v.pares,
    }))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

/* -------------------- componente principal -------------------- */

export default function ReportesPage() {
  // en el futuro sólo admin/supervisor
  useRoleGuardTemp(["admin", "supervisor"]);

  const [month, setMonth] = useState<string>(
    firstDayOfMonthKey(new Date())
  );
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ReporteHorasItem[]>([]);
  const [daily, setDaily] = useState<Record<string, DailyItem[]>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [dRange, setDRange] = useState<DetailRange>("mes");

  useEffect(() => {
    ensureAnonAuth().catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params: { month: string; dni?: string | null } = {
          month,
        };
        const qDigits = q.replace(/\D/g, "");
        if (qDigits.length >= 6) params.dni = qDigits;
        const res = await reporteHorasFn(params);
        setItems(res);
      } finally {
        setLoading(false);
      }
    })();
  }, [month, q]);

  const filtered = useMemo(() => {
    const txt = q.trim().toLowerCase();
    if (!txt) return items;
    return items.filter((i) => {
      const hay = [i.dni, i.nombre || "", i.rango || ""]
        .join(" ")
        .toLowerCase();
      return hay.includes(txt);
    });
  }, [items, q]);

  const toggleExpand = async (dni: string) => {
    const isOpen = !!expanded[dni];
    if (isOpen) {
      setExpanded((s) => ({ ...s, [dni]: false }));
      return;
    }
    if (!daily[dni]) {
      setLoading(true);
      try {
        const detalle = await fetchDailyForDni(dni, month);
        setDaily((s) => ({ ...s, [dni]: detalle }));
      } finally {
        setLoading(false);
      }
    }
    setExpanded((s) => ({ ...s, [dni]: true }));
  };

  const onExportResumen = () => {
    const rows = filtered.map((r) => ({
      dni: r.dni,
      nombre: r.nombre ?? "",
      rango: r.rango ?? "",
      horas: toHHMMfromMs(normalizeToMs(r.horas)),
      pares: r.pares,
    }));
    exportToCSV(
      rows,
      [
        { key: "dni", label: "DNI" },
        { key: "nombre", label: "Nombre" },
        { key: "rango", label: "Rango" },
        { key: "horas", label: "Horas (mes)" },
        { key: "pares", label: "Pares (mes)" },
      ],
      `resumen_${month}`
    );
  };

  const onExportDetalle = (dni: string) => {
    const det = daily[dni] ?? [];
    const rangeInfo = detailRangeFor(month, dRange);
    const vis = det.filter((d) => {
      const dt = new Date(d.dateKey);
      return (
        dt.getTime() >= rangeInfo.start.getTime() &&
        dt.getTime() <= rangeInfo.end.getTime()
      );
    });
    const rows = vis.map((d) => ({
      fecha: d.display,
      pares: d.pares,
      horas: toHHMMfromMs(d.ms),
    }));
    exportToCSV(
      rows,
      [
        { key: "fecha", label: "Fecha" },
        { key: "pares", label: "Pares" },
        { key: "horas", label: "Horas" },
      ],
      `detalle_${dni}_${month}_${dRange}`
    );
  };

  const detailRange = detailRangeFor(month, dRange);

  return (
    <main className="min-h-screen flex flex-col bg-[#050a16] text-slate-100">
      <section className="flex flex-1 items-start justify-center p-6">
        <div className="w-full max-w-5xl rounded-xl bg-slate-900/60 border border-white/10 shadow-xl p-6 text-sm">
          {/* Header interno */}
          <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-base font-semibold text-slate-100 leading-tight">
                Reportes
              </div>
              <p className="text-[11px] text-slate-500">
                Resumen mensual por persona. Abrí una fila para ver el{" "}
                <b className="text-slate-300 font-semibold">
                  detalle
                </b>{" "}
                y filtralo por Hoy / Semana / Mes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[12px]">
              <input
                type="month"
                className="rounded-lg bg-slate-800/80 border border-white/10 px-3 py-2 text-[12px] text-slate-100 outline-none focus:border-cyan-400"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                title="Mes del reporte (resumen)"
              />

              <input
                placeholder="Buscar DNI / Apellido / Nombres"
                className="w-64 rounded-lg bg-slate-800/80 border border-white/10 px-3 py-2 text-[12px] text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">
                  Detalle:
                </span>
                <div className="flex overflow-hidden rounded-lg border border-white/10 bg-slate-800/80">
                  {(["hoy", "semana", "mes"] as DetailRange[]).map(
                    (r) => (
                      <button
                        key={r}
                        onClick={() => setDRange(r)}
                        className={[
                          "px-3 py-2 text-[11px]",
                          dRange === r
                            ? "bg-cyan-600 text-white"
                            : "hover:bg-white/10 text-slate-200",
                        ].join(" ")}
                        title={`Filtrar detalle: ${r}`}
                      >
                        {r === "hoy"
                          ? "Hoy"
                          : r === "semana"
                          ? "Semana"
                          : "Mes"}
                      </button>
                    )
                  )}
                </div>
              </div>

              <button
                onClick={onExportResumen}
                className="rounded-lg border border-white/10 bg-slate-800/80 px-3 py-2 text-[12px] text-slate-100 hover:bg-white/10"
              >
                Exportar resumen CSV
              </button>
            </div>
          </header>

          {/* Tabla resumen general */}
          <div className="overflow-x-auto rounded-lg border border-white/10 bg-slate-800/40">
            <table className="min-w-full text-left text-[12px] text-slate-200">
              <thead className="bg-slate-800/60 text-[11px] text-slate-400 uppercase">
                <tr className="[&>th]:px-4 [&>th]:py-2 font-medium">
                  <th>DNI</th>
                  <th>Nombre</th>
                  <th>Rango</th>
                  <th>Horas</th>
                  <th>Pares</th>
                  <th></th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/5">
                {loading && (
                  <tr>
                    <td
                      className="px-4 py-6 text-center text-slate-500 text-xs"
                      colSpan={6}
                    >
                      Cargando…
                    </td>
                  </tr>
                )}

                {!loading &&
                  filtered.map((r) => {
                    const ms = normalizeToMs(r.horas);
                    const isOpen = !!expanded[r.dni];
                    const detalle = daily[r.dni];

                    return (
                      <Fragment key={r.dni}>
                        {/* Fila resumen */}
                        <tr className="hover:bg-white/5">
                          <td className="px-4 py-2 font-medium text-slate-100">
                            {r.dni}
                          </td>
                          <td className="px-4 py-2 text-slate-200">
                            {r.nombre ?? "—"}
                          </td>
                          <td className="px-4 py-2 text-slate-300 text-[11px]">
                            {r.rango ?? "—"}
                          </td>
                          <td className="px-4 py-2 text-slate-100">
                            {toHHMMfromMs(ms)}
                          </td>
                          <td className="px-4 py-2 text-slate-200">
                            {r.pares}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <button
                              onClick={() => toggleExpand(r.dni)}
                              className="rounded-lg border border-white/10 bg-slate-800/80 px-3 py-1 text-[11px] text-slate-100 hover:bg-white/10"
                            >
                              {isOpen ? "Ocultar" : "Ver detalle"}
                            </button>
                          </td>
                        </tr>

                        {/* Fila detalle expandida */}
                        {isOpen && (
                          <tr className="bg-white/2">
                            <td
                              colSpan={6}
                              className="px-6 py-4 bg-slate-900/40"
                            >
                              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div className="text-[11px] text-slate-400 leading-relaxed">
                                  Rango del detalle:{" "}
                                  <span className="font-medium text-slate-200">
                                    {detailRange.label}
                                  </span>{" "}
                                  — {fmtDateLocal(detailRange.start)} a{" "}
                                  {fmtDateLocal(detailRange.end)}
                                </div>

                                <button
                                  onClick={() => onExportDetalle(r.dni)}
                                  className="self-start rounded-lg border border-white/10 bg-slate-800/80 px-3 py-1 text-[11px] text-slate-100 hover:bg-white/10"
                                >
                                  Exportar detalle CSV
                                </button>
                              </div>

                              {!detalle && (
                                <p className="text-[12px] text-slate-400">
                                  Cargando detalle…
                                </p>
                              )}

                              {!!detalle && detalle.length === 0 && (
                                <p className="text-[12px] text-slate-400">
                                  Sin movimientos en el mes.
                                </p>
                              )}

                              {!!detalle && detalle.length > 0 && (() => {
                                const rangeInfo = detailRange;
                                const vis = detalle.filter((d) => {
                                  const dt = new Date(d.dateKey);
                                  return (
                                    dt.getTime() >=
                                      rangeInfo.start.getTime() &&
                                    dt.getTime() <=
                                      rangeInfo.end.getTime()
                                  );
                                });
                                const totMs = vis.reduce(
                                  (s, d) => s + d.ms,
                                  0
                                );
                                const totPares = vis.reduce(
                                  (s, d) => s + d.pares,
                                  0
                                );

                                return (
                                  <div className="overflow-x-auto rounded-lg border border-white/10 bg-slate-800/40">
                                    <table className="min-w-full text-left text-[12px] text-slate-200">
                                      <thead className="bg-slate-800/60 text-[11px] text-slate-400 uppercase">
                                        <tr className="[&>th]:px-4 [&>th]:py-2 font-medium">
                                          <th>Fecha</th>
                                          <th>Pares</th>
                                          <th>Horas</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-white/5">
                                        {vis.map((d) => (
                                          <tr
                                            key={d.dateKey}
                                            className="hover:bg-white/5"
                                          >
                                            <td className="px-4 py-2 text-slate-200">
                                              {d.display}
                                            </td>
                                            <td className="px-4 py-2 text-slate-200">
                                              {d.pares}
                                            </td>
                                            <td className="px-4 py-2 text-slate-100">
                                              {toHHMMfromMs(d.ms)}
                                            </td>
                                          </tr>
                                        ))}

                                        <tr className="bg-white/5 font-medium">
                                          <td className="px-4 py-2 text-slate-100">
                                            Total ({rangeInfo.label})
                                          </td>
                                          <td className="px-4 py-2 text-slate-200">
                                            {totPares}
                                          </td>
                                          <td className="px-4 py-2 text-slate-100">
                                            {toHHMMfromMs(totMs)}
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>
                                );
                              })()}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
              </tbody>
            </table>
          </div>

          <footer className="text-[11px] text-center text-slate-500 pt-8">
            Sistema de Control de Acceso · Luson Seguridad © 2025
          </footer>
        </div>
      </section>
    </main>
  );
}

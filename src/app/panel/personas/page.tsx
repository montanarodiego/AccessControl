"use client";

import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  type QueryDocumentSnapshot,
  type DocumentData,
} from "firebase/firestore";
import { db, ensureAnonAuth } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";

function useRoleGuardTemp(allowedRoles: string[]) {
  // igual que antes: todavía no bloquea
  const { role, loading } = useAuth();
  return { allowed: true, role, loading };
}

type Row = {
  id: string;
  dni: string;
  apellido: string | null;
  nombres: string | null;
  rango?: string | null;
  sexo?: "M" | "F" | null;
};

type PersonaDoc = {
  dni?: string;
  apellido?: string | null;
  nombres?: string | null;
  rango?: string | null;
  sexo?: string | null;
};

function mapDoc(d: QueryDocumentSnapshot<DocumentData>): Row {
  const v = d.data() as PersonaDoc;

  const rawSexo = (v.sexo ?? "").toString().toUpperCase();
  const sexo: Row["sexo"] =
    rawSexo === "M" ? "M" : rawSexo === "F" ? "F" : null;

  return {
    id: d.id,
    dni: String(v.dni ?? ""),
    apellido: v.apellido ?? null,
    nombres: v.nombres ?? null,
    rango: v.rango ?? null,
    sexo,
  };
}

export default function PersonasPage() {
  // Sólo admin y supervisor en el futuro
  useRoleGuardTemp(["admin", "supervisor"]);

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [qtext, setQtext] = useState("");

  useEffect(() => {
    (async () => {
      await ensureAnonAuth();
      setLoading(true);
      try {
        const qRef = query(
          collection(db, "personas"),
          orderBy("dni", "asc"),
          limit(200)
        );
        const snap = await getDocs(qRef);
        const list: Row[] = [];
        snap.forEach((d) => list.push(mapDoc(d)));
        setRows(list);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = rows.filter((r) => {
    const txt = (
      r.dni +
      " " +
      (r.apellido ?? "") +
      " " +
      (r.nombres ?? "")
    ).toLowerCase();
    return txt.includes(qtext.toLowerCase());
  });

  return (
    <main className="min-h-screen flex flex-col bg-[#050a16] text-slate-100">
      <section className="flex flex-1 items-start justify-center p-6">
        <div className="w-full max-w-5xl rounded-xl bg-slate-900/60 border border-white/10 shadow-xl p-6 text-sm">
          {/* Header interno */}
          <header className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-base font-semibold text-slate-100 leading-tight">
                Personas
              </div>
              <div className="text-[11px] text-slate-500">
                Listado de DNI registrados
              </div>
            </div>

            <div>
              <input
                placeholder="Buscar por DNI / Apellido / Nombre"
                className="w-full sm:w-80 rounded-lg bg-slate-800/80 border border-white/10 px-3 py-2 text-[12px] text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400"
                value={qtext}
                onChange={(e) => setQtext(e.target.value)}
              />
            </div>
          </header>

          {/* Tabla */}
          <div className="overflow-x-auto rounded-lg border border-white/10 bg-slate-800/40">
            <table className="min-w-full text-left text-[12px] text-slate-200">
              <thead className="bg-slate-800/60 text-[11px] text-slate-400 uppercase">
                <tr className="[&>th]:px-3 [&>th]:py-2 font-medium">
                  <th>DNI</th>
                  <th>Apellido</th>
                  <th>Nombres</th>
                  <th>Sexo</th>
                  <th>Rango</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td
                      className="px-3 py-6 text-center text-slate-500 text-xs"
                      colSpan={5}
                    >
                      Cargando…
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-white/5 text-[12px] text-slate-200"
                    >
                      <td className="px-3 py-2 font-medium text-slate-100">
                        {r.dni}
                      </td>
                      <td className="px-3 py-2">{r.apellido ?? "—"}</td>
                      <td className="px-3 py-2">{r.nombres ?? "—"}</td>
                      <td className="px-3 py-2 text-slate-300">
                        {r.sexo ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-500 text-[11px]">
                        {r.rango ?? "—"}
                      </td>
                    </tr>
                  ))
                )}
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

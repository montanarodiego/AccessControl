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
  // placeholder igual que personas: no bloquea todavía
  const { role, loading } = useAuth();
  return { allowed: true, role, loading };
}

type Row = {
  id: string;
  dni: string;
  tipo: string; // "registro" | "entrada" | "salida"
  sitio: string;
  ts: number;
  origen?: string | null;
};

function mapDoc(d: QueryDocumentSnapshot<DocumentData>): Row {
  const v = d.data() as Record<string, unknown>;
  return {
    id: d.id,
    dni: String(v.dni ?? ""),
    tipo: String(v.tipo ?? "registro"),
    sitio: String(v.sitio ?? ""),
    ts: (v.ts as number) ?? Date.now(),
    origen: (v.origen as string) || null,
  };
}

function formatFecha(ts: number) {
  const dd = new Date(ts);
  const f = dd.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const h = dd
    .toLocaleTimeString("es-AR", { hour12: false })
    .padStart(8, "0");
  return `${f}, ${h}`;
}

export default function MovimientosPage() {
  // Sólo admin/supervisor en el futuro:
  useRoleGuardTemp(["admin", "supervisor"]);

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      await ensureAnonAuth();
      setLoading(true);
      try {
        const qRef = query(
          collection(db, "movimientos"),
          orderBy("ts", "desc"),
          limit(100)
        );
        const snap = await getDocs(qRef);
        const list: Row[] = [];
        snap.forEach((doc) => list.push(mapDoc(doc)));
        setRows(list);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <main className="min-h-screen flex flex-col bg-[#050a16] text-slate-100">
      <section className="flex flex-1 items-start justify-center p-6">
        <div className="w-full max-w-5xl rounded-xl bg-slate-900/60 border border-white/10 shadow-xl p-6 text-sm">
          {/* Título */}
          <header className="mb-4">
            <div className="text-base font-semibold text-slate-100 leading-tight">
              Movimientos
            </div>
            <div className="text-[11px] text-slate-500">
              Últimos 100 registros
            </div>
          </header>

          {/* Tabla */}
          <div className="overflow-x-auto rounded-lg border border-white/10 bg-slate-800/40">
            <table className="min-w-full text-left text-[12px] text-slate-200">
              <thead className="bg-slate-800/60 text-[11px] text-slate-400 uppercase">
                <tr className="[&>th]:px-3 [&>th]:py-2 font-medium">
                  <th>Fecha</th>
                  <th>DNI</th>
                  <th>Tipo</th>
                  <th>Sitio</th>
                  <th>Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-slate-500 text-xs"
                    >
                      Cargando...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-slate-500 text-xs"
                    >
                      No hay movimientos
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr
                      key={row.id}
                      className="text-[12px] text-slate-200 hover:bg-white/5"
                    >
                      <td className="px-3 py-2 text-slate-300">
                        {formatFecha(row.ts)}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-100">
                        {row.dni}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={[
                            "inline-flex rounded px-2 py-[2px] text-[10px] font-medium border",
                            row.tipo === "entrada"
                              ? "bg-emerald-600/20 text-emerald-300 border-emerald-500/30"
                              : row.tipo === "salida"
                              ? "bg-rose-600/20 text-rose-300 border-rose-500/30"
                              : "bg-slate-600/20 text-slate-300 border-slate-500/30",
                          ].join(" ")}
                        >
                          {row.tipo}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {row.sitio}
                      </td>
                      <td className="px-3 py-2 text-slate-500 text-[11px]">
                        {row.origen ?? "—"}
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

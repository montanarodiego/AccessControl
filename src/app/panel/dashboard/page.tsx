"use client";

import { useAuth } from "@/lib/auth";

export default function DashboardPage() {
  const { role } = useAuth();

  const movimientosHoy = 0;
  const entradasHoy = 0;
  const salidasHoy = 0;

  return (
    <main className="min-h-screen flex flex-col bg-[#050a16] text-slate-100">
      {/* Contenido centrado en una tarjeta */}
      <section className="flex flex-1 items-start justify-center p-6">
        <div className="w-full max-w-5xl rounded-xl bg-slate-900/60 border border-white/10 shadow-xl p-6">
          {/* Header interno */}
          <header className="mb-6">
            <div className="text-base font-semibold text-slate-100 leading-tight">
              Dashboard
            </div>
            <div className="text-[11px] text-slate-500">
              Rol actual:{" "}
              <span className="text-cyan-300 font-medium">
                {role ?? "sin-rol"}
              </span>
            </div>
          </header>

          {/* Métricas en grid */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            <div className="rounded-lg bg-slate-800/80 border border-white/10 p-4 shadow-inner">
              <div className="text-[11px] text-slate-400">
                Movimientos hoy
              </div>
              <div className="text-slate-100 font-semibold text-lg leading-none mt-1">
                {movimientosHoy}
              </div>
            </div>

            <div className="rounded-lg bg-slate-800/80 border border-white/10 p-4 shadow-inner">
              <div className="text-[11px] text-slate-400">
                Entradas hoy
              </div>
              <div className="text-slate-100 font-semibold text-lg leading-none mt-1">
                {entradasHoy}
              </div>
            </div>

            <div className="rounded-lg bg-slate-800/80 border border-white/10 p-4 shadow-inner">
              <div className="text-[11px] text-slate-400">
                Salidas hoy
              </div>
              <div className="text-slate-100 font-semibold text-lg leading-none mt-1">
                {salidasHoy}
              </div>
            </div>
          </section>

          {/* Footer interno */}
          <footer className="text-[11px] text-center text-slate-500 pt-8">
            Sistema de Control de Acceso · Luson Seguridad © 2025
          </footer>
        </div>
      </section>
    </main>
  );
}

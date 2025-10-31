"use client";

import React from "react";
import HeaderNav from "@/components/HeaderNav";
import RouteGuard from "@/components/RouteGuard";

export default function ScannerPage() {
  return (
    <RouteGuard allow={["admin", "supervisor", "personal"]}>
      <main className="min-h-screen flex flex-col bg-[#050a16] text-slate-100">
        {/* Header con navegación y botón Salir */}
        <HeaderNav />

        {/* Contenido principal centrado */}
        <section className="flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-slate-900/60 border border-white/10 shadow-xl p-6 text-center">
            <header className="flex items-start justify-between text-xs text-slate-400 mb-4">
              <div className="text-left">
                <div className="text-[10px] uppercase tracking-wide text-slate-500">
                  Luson
                </div>
                <div className="text-[10px] uppercase tracking-wide text-cyan-300">
                  Seguridad
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center rounded-md bg-emerald-600/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-500/30">
                  Listo
                </span>
              </div>
            </header>

            <h1 className="text-xl font-semibold tracking-tight text-cyan-300">
              Escáner de DNI
            </h1>

            <div className="mt-4 rounded-lg bg-slate-800/80 border border-white/10 px-4 py-6 text-[13px] text-slate-200 shadow-inner">
              <p className="text-slate-400 text-xs">
                Apuntá el lector al código PDF417
                <br />
                (o pegá el bloque de texto con <kbd>Ctrl</kbd> + <kbd>V</kbd>)
              </p>
            </div>

            <footer className="text-[11px] text-center text-slate-500 pt-6">
              Sistema de Control de Acceso · Luson Seguridad © 2025
            </footer>
          </div>
        </section>
      </main>
    </RouteGuard>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function RootRedirect() {
  const router = useRouter();
  const { email, loading } = useAuth();

  useEffect(() => {
    if (loading) return; // todavía no sé nada, no redirijo

    if (!email) {
      // nadie logueado
      router.replace("/login");
    } else {
      // hay sesión
      router.replace("/scanner");
    }
  }, [loading, email, router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#050a16] text-slate-100">
      <div className="text-center text-sm text-slate-400">
        <div className="animate-pulse text-slate-300 font-medium">
          Cargando...
        </div>
        <div className="text-[11px] mt-2 text-slate-500">
          Sistema de Control de Acceso · Luson Seguridad © 2025
        </div>
      </div>
    </main>
  );
}

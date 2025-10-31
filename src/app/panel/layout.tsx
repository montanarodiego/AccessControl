"use client";

import type { ReactNode } from "react";
import HeaderNav from "@/components/HeaderNav";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen flex flex-col bg-[#050a16] text-slate-100">
      {/* Navbar global (rol, email, logout, links del panel) */}
      <HeaderNav />

      {/* Lo que cada subpágina (/dashboard, /personas, etc.) nos mande */}
      {children}
    </main>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const links = [
  { href: "/", label: "Escáner" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/personas", label: "Personas" },
  { href: "/movimientos", label: "Movimientos" },
  { href: "/reportes", label: "Reportes" },
];

export default function Topbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/70 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-screen-xl items-center justify-between px-4">
        <Link href="/" className="font-semibold">
          <span className="text-slate-300">Luson</span>{" "}
          <span className="text-cyan-400">Seguridad</span>
        </Link>

        <nav className="flex gap-1 rounded-xl bg-white/5 p-1">
          {links.map((l) => {
            const active = l.href === "/"
              ? pathname === "/"
              : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={clsx(
                  "rounded-lg px-3 py-1.5 text-sm transition",
                  active
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-slate-300 hover:bg-white/10"
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

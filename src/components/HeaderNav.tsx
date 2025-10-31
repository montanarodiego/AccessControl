"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function HeaderNav() {
  const { email, role, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  // Menú según rol
  // personal: sólo escáner
  // supervisor / admin: panel completo
  let navItems: Array<{ href: string; label: string }> = [
    { href: "/scanner", label: "Escáner" },
  ];

  if (role === "admin" || role === "supervisor") {
    navItems = [
      { href: "/scanner", label: "Escáner" },
      { href: "/panel/dashboard", label: "Dashboard" },
      { href: "/panel/movimientos", label: "Movimientos" },
      { href: "/panel/personas", label: "Personas" },
      // más tarde podés sumar { href: "/panel/reportes", label: "Reportes" },
    ];
  }

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/40 backdrop-blur">
      <div className="mx-auto flex w-full max-w-screen-xl items-start justify-between px-3 py-2 text-sm">
        {/* Info de marca + usuario */}
        <div className="flex flex-col leading-tight text-xs">
          <div className="font-semibold flex gap-1">
            <span className="text-cyan-400">Luson</span>
            <span className="text-slate-200">Seguridad</span>
          </div>

          {email ? (
            <div className="text-[11px] text-slate-400">
              <span className="text-slate-200">{email}</span>{" "}
              <span className="text-slate-500">
                ({role ?? "sin rol"})
              </span>
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 italic">
              Sin sesión
            </div>
          )}
        </div>

        {/* Navegación a la derecha */}
        <nav className="flex flex-wrap items-center gap-2 text-[12px]">
          {navItems.map((item) => {
            const active =
              pathname === item.href || pathname?.startsWith(item.href + "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "rounded-lg px-3 py-1 font-medium transition-colors",
                  active
                    ? "bg-cyan-600 text-black shadow-[0_0_20px_rgba(34,211,238,.4)]"
                    : "text-slate-300 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}

          {email && (
            <button
              onClick={handleLogout}
              className="ml-2 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:bg-white/10 hover:text-slate-200"
            >
              Salir
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}

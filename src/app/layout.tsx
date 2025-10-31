import "./globals.css";
import Providers from "./Providers";
import type { ReactNode } from "react";

export const metadata = {
  title: "Luson Seguridad",
  description: "Sistema de Control de Accesos • Luson Seguridad © 2025",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="es">
      <body className="bg-slate-950 text-slate-100 min-h-screen antialiased">
        {/* AuthProvider vive adentro de Providers */}
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}

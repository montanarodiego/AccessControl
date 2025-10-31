"use client";

import { ReactNode } from "react";

interface Props {
  allow: string[]; // lo dejamos para más adelante
  children: ReactNode;
}

export default function RouteGuard({ children }: Props) {
  // Por ahora no bloqueamos nada.
  // Más adelante volvemos a poner la lógica de auth/roles
  // cuando AuthProvider ya escuche Firebase en serio.
  return <>{children}</>;
}

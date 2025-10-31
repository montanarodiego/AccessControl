// src/lib/roles.ts

// los únicos roles válidos en la app
export const ROLES = ["admin", "supervisor", "personal"] as const;

// tipo literal "admin" | "supervisor" | "personal"
export type UserRole = (typeof ROLES)[number];

// helper rápido: dado un role string cualquiera, devolveme
// un rol válido o "sin-rol" si no coincide
export function normalizeRole(raw: unknown): UserRole | "sin-rol" {
  if (typeof raw === "string" && ROLES.includes(raw as UserRole)) {
    return raw as UserRole;
  }
  return "sin-rol";
}

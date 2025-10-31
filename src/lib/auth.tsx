"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

// Roles permitidos en Luson
export type UserRole = "admin" | "supervisor" | "personal" | "sin-rol";

export interface AuthValue {
  email: string | null;         // mail del user logueado (o null si no hay sesión)
  role: UserRole | null;        // rol del user (admin | supervisor | personal | sin-rol) o null si todavía cargando
  loading: boolean;             // true mientras estamos resolviendo sesión/rol
  logout: () => Promise<void>;  // cerrar sesión
}

// 1. Creamos el contexto
const AuthCtx = createContext<AuthValue | null>(null);

// 2. Provider global
export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // 🔐 Sync con Firebase Auth
  useEffect(() => {
    // Nos suscribimos a cambios de sesión (login / logout / refresh)
    const unsub = onAuthStateChanged(auth, async (firebaseUser: User | null) => {
      // arrancamos en "cargando"
      setLoading(true);

      if (!firebaseUser) {
        // nadie logueado
        setEmail(null);
        setRole(null);
        setLoading(false);
        return;
      }

      // hay usuario logueado en Firebase
      const userEmail = firebaseUser.email ?? null;
      setEmail(userEmail);

      // buscamos su rol en Firestore:
      // asumimos que guardaste algo tipo:
      //   users/{uid} => { role: "admin" | "supervisor" | "personal" }
      // si eso todavía no está en tu base, devolvemos "personal" como default
      try {
        const ref = doc(db, "users", firebaseUser.uid);
        const snap = await getDoc(ref);

        if (snap.exists()) {
          const data = snap.data() as { role?: string };
          const r = data.role ?? "personal";
          // validamos que sea un rol permitido
          if (
            r === "admin" ||
            r === "supervisor" ||
            r === "personal"
          ) {
            setRole(r);
          } else {
            setRole("sin-rol"); // fallback si hay algo raro
          }
        } else {
          // si no hay doc del user todavía en Firestore
          // asumimos mínimo acceso al escáner
          setRole("personal");
        }
      } catch (err) {
        console.error("[AuthProvider] Error leyendo rol:", err);
        setRole("sin-rol");
      }

      setLoading(false);
    });

    return () => unsub();
  }, []);

  // Cerrar sesión real (Firebase + contexto)
  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("[AuthProvider] Error en logout:", err);
    } finally {
      // limpiamos estado local por las dudas
      setEmail(null);
      setRole(null);
    }
  };

  const value: AuthValue = useMemo(
    () => ({
      email,
      role,
      loading,
      logout,
    }),
    [email, role, loading]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

// 3. Hook de acceso
export function useAuth(): AuthValue {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}

// 4. Hook de protección por rol (lo dejamos listo para usar cuando quieras bloquear páginas internas)
export function useRoleGuard(
  allowed: Array<UserRole>
): { allowed: boolean; role: UserRole | null; loading: boolean } {
  const { role, loading } = useAuth();

  if (loading) {
    return {
      allowed: false,
      role,
      loading: true,
    };
  }

  // si todavía no obtuvimos role (null), no habilitamos
  if (!role) {
    return {
      allowed: false,
      role: null,
      loading: false,
    };
  }

  return {
    allowed: allowed.includes(role),
    role,
    loading: false,
  };
}

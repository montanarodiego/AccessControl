"use client";

import { FormEvent, useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { FirebaseError } from "firebase/app";

export default function LoginPage() {
  const router = useRouter();
  const { email: sessionEmail, loading } = useAuth();

  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function getReadableErrorMessage(ex: unknown): string {
    if (ex instanceof FirebaseError) {
      return ex.message || "Error de autenticación";
    }
    if (
      typeof ex === "object" &&
      ex !== null &&
      "message" in ex &&
      typeof (ex as { message?: unknown }).message === "string"
    ) {
      return (ex as { message: string }).message;
    }
    return "No se pudo iniciar sesión";
  }

  // este es el submit real del form
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    console.log("[LOGIN] submit fired");

    // limpiamos error viejo, marcamos cargando
    setErr(null);
    setSubmitting(true);

    try {
      console.log("[LOGIN] calling Firebase signInWithEmailAndPassword");
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      console.log("[LOGIN] auth OK:", cred.user?.email);

      // si logueó bien, vamos directo a /scanner
      router.replace("/scanner");
    } catch (ex) {
      console.error("[LOGIN] ERROR:", ex);
      const msg = getReadableErrorMessage(ex);
      setErr(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // si ya estoy logueado según el contexto (cuando después conectemos bien auth)
  if (!loading && sessionEmail) {
    console.log("[LOGIN] already logged in, redirecting to /scanner");
    router.replace("/scanner");
    return null;
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
      <form
        onSubmit={onSubmit}
        className="bg-slate-800 rounded-xl p-6 w-full max-w-sm shadow-lg space-y-4"
      >
        <h1 className="text-center text-xl font-semibold text-cyan-400">
          Iniciar sesión
        </h1>

        {err && (
          <p className="text-red-400 text-sm text-center">
            {err}
          </p>
        )}

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-300">
            Email
          </label>
          <input
            className="w-full rounded bg-slate-900 border border-slate-700 px-3 py-2 text-slate-100 text-sm outline-none focus:border-cyan-400"
            type="email"
            value={email}
            disabled={submitting}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-300">
            Contraseña
          </label>
          <input
            className="w-full rounded bg-slate-900 border border-slate-700 px-3 py-2 text-slate-100 text-sm outline-none focus:border-cyan-400"
            type="password"
            value={pass}
            disabled={submitting}
            onChange={(e) => setPass(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed py-2 font-semibold text-sm text-slate-900"
        >
          {submitting ? "Ingresando..." : "Ingresar"}
        </button>

        <p className="text-[11px] text-center text-slate-500 pt-2">
          Sistema de Control de Acceso · Luson Seguridad © 2025
        </p>
      </form>
    </main>
  );
}

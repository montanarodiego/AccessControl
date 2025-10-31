// src/lib/firebase.ts
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

const firebaseConfig = {
  apiKey: "AIzaSyDRPBzITbnp0nVDyxXhNaBCdpmDaN33fkU",
  authDomain: "lectordni-fcc8a.firebaseapp.com",
  projectId: "lectordni-fcc8a",
  storageBucket: "lectordni-fcc8a.firebasestorage.app",
  messagingSenderId: "296585023431",
  appId: "1:296585023431:web:6fd8a384667730538293e2",
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, "southamerica-east1");

export async function ensureAnonAuth(): Promise<void> {
  if (!auth.currentUser) await signInAnonymously(auth);
}

export type PersonaPayload = {
  dni: string;
  apellido: string | null;
  nombres: string | null;
  sexo: "M" | "F" | "X" | null;   // <- agrega "X" aquí
  fechaNacimiento: string | null; // dd-mm-yyyy
  fechaEmision: string | null;     // dd-mm-yyyy
  fechaVencimiento: string | null; // dd-mm-yyyy
  ejemplar: string | null;
  rango?: string | null;
};


export type RegistrarPayload = {
  dni: string;
  sitio: string;
  tz: string;
  origen: string;
  persona?: PersonaPayload;
};

export type RegistrarResponse = {
  ok: boolean;
  ignoredByDebounce?: boolean;
  tipo?: "registro" | "entrada" | "salida";
  sitio?: string;
  tz?: string;
};

// ---- Callables wrappers ----
export async function registrarMovimientoFn(payload: RegistrarPayload): Promise<RegistrarResponse> {
  const fn = httpsCallable(functions, "registrarMovimiento");
  const res = await fn(payload);
  return res.data as RegistrarResponse;
}

export type ReporteHorasParams = { month: string; dni?: string | null };
export type ReporteHorasItem = {
  dni: string;
  nombre: string | null;
  rango: string | null;
  horas: number;
  pares: number;
};

export async function reporteHorasFn(params: ReporteHorasParams): Promise<ReporteHorasItem[]> {
  const fn = httpsCallable(functions, "reporteHoras");
  const res = await fn(params);
  return (res.data as ReporteHorasItem[]) ?? [];
}

export type StatsResumen = {
  totalMovimientosHoy: number;
  entradasHoy: number;
  salidasHoy: number;
};

export async function statsResumenFn(params?: { date?: string }): Promise<StatsResumen> {
  const fn = httpsCallable(functions, "statsResumen");
  const res = await fn(params ?? {});
  return (res.data as StatsResumen) ?? { totalMovimientosHoy: 0, entradasHoy: 0, salidasHoy: 0 };
}

export type SetPersonaPayload = {
  dni: string;
  rango?: string | null;
  apellido?: string | null;
  nombres?: string | null;
};

export async function setPersonaFn(payload: SetPersonaPayload): Promise<{ ok: true }> {
  const fn = httpsCallable(functions, "setPersona");
  const res = await fn(payload);
  return (res.data as { ok: true }) ?? { ok: true };
}

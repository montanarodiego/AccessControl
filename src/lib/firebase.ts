// src/lib/firebase.ts
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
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
  sexo: "M" | "F" | "X" | null;
  fechaNacimiento: string | null;
  fechaEmision: string | null;
  fechaVencimiento: string | null;
  ejemplar: string | null;
  rango2: string | null;
};

export type RegistrarPayload = {
  dni: string;
  sitio: string;
  tz: string;
  origen: string;
  persona?: PersonaPayload;
};

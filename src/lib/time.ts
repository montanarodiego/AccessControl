const TZ = "America/Argentina/Buenos_Aires";

export function firstDayOfMonthKey(d: Date = new Date()): string {
  // YYYY-MM
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function monthRange(monthKey: string): { start: Date; end: Date } {
  const [y, m] = monthKey.split("-").map((x) => parseInt(x, 10));
  const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
  const end = new Date(y, m, 1, 0, 0, 0, 0); // 1ro del mes siguiente
  return { start, end };
}

export function fmtDateLocal(d: Date): string {
  // dd/MM/yyyy según TZ
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function localDateKey(d: Date): string {
  // YYYY-MM-DD en la TZ deseada
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return f.format(d); // ej: 2025-09-27
}

export function toHHMMfromMs(ms: number): string {
  if (!ms || ms < 0) return "00:00";
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Útil si viene en horas (número "chico"). Si es muy grande lo tomamos como ms.
export function normalizeToMs(value: number): number {
  // Heurística: si es menor a 1e6 probablemente sean horas (p.ej 160)
  if (value < 1e6) return Math.round(value * 3600000);
  return value; // ya eran ms
}

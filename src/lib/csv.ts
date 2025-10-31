// src/lib/csv.ts

export type CsvHeader<T extends Record<string, unknown>> = {
  key: keyof T;
  label: string;
};

function esc(v: unknown): string {
  const s = String(v ?? "");
  // Si hay comillas o saltos de línea, escapamos y entrecomillamos
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  }
  return s;
}

/**
 * Exporta un CSV en el navegador.
 * @param rows    Filas de datos (objetos plano)
 * @param headers Columnas a exportar (orden y etiquetas)
 * @param filename Nombre del archivo (se agrega .csv si falta)
 */
export function exportToCSV<T extends Record<string, unknown>>(
  rows: T[],
  headers: CsvHeader<T>[],
  filename: string
): void {
  const head = headers.map((h) => esc(h.label)).join(",");
  const body = rows.map((r) => headers.map((h) => esc(r[h.key])).join(",")).join("\n");
  const csv = [head, body].filter(Boolean).join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

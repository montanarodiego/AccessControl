// src/lib/pdf417.ts
export type ParsedDni = {
  dni: string | null;
  apellido: string | null;
  nombres: string | null;
  sexo: "M" | "F" | null;
  ejemplar: string | null;                 // A, B, C...
  fechaNacimiento: string | null;          // dd-mm-yyyy
  fechaEmision: string | null;             // dd-mm-yyyy
  fechaVencimiento: string | null;         // dd-mm-yyyy
};

function toTitle(s: string) {
  return s
    .toLowerCase()
    .replace(/\b[\p{L}ÁÉÍÓÚÑÜ][\p{L}\p{M}ÁÉÍÓÚÑÜ]*/gu, w => w[0].toUpperCase() + w.slice(1));
}

function norm(s: string) {
  return s
    .toUpperCase()
    .replace(/\r?\n/g, " ")
    .replace(/[|^]/g, "*")     // normalizo separadores raros a *
    .replace(/[,\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function grabDates(input: string): string[] {
  // dd-mm-aaaa (acepta / . -)
  const re = /\b(\d{2})[\/\.-](\d{2})[\/\.-](\d{4})\b/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) {
    out.push(`${m[1]}-${m[2]}-${m[3]}`);
  }
  // quita duplicados y ordena por fecha
  const unique = Array.from(new Set(out));
  unique.sort((a, b) => {
    const ay = a.slice(6), am = a.slice(3, 5), ad = a.slice(0, 2);
    const by = b.slice(6), bm = b.slice(3, 5), bd = b.slice(0, 2);
    return (ay+am+ad).localeCompare(by+bm+bd);
  });
  return unique;
}

export function parseDniPdf417(raw: string): ParsedDni {
  const s = norm(raw);

  // Tokens alfanuméricos para heurísticas
  const tokens = s.split(/[^A-Z0-9ÁÉÍÓÚÑÜ-]+/i).filter(Boolean);

  // DNI: primer bloque de 7 a 9 dígitos
  const dni = (tokens.find(t => /^\d{7,9}$/.test(t)) ?? null) as string | null;

  // SEXO: primer M o F suelta
  const sexo = (tokens.find(t => /^[MF]$/.test(t)) ?? null) as "M" | "F" | null;

  // EJEMPLAR: generalmente es la letra inmediatamente después del DNI,
  // y NO es M/F (esas las reservamos para sexo).
  let ejemplar: string | null = null;
  if (dni) {
    const idx = tokens.findIndex(t => t === dni);
    if (idx >= 0) {
      const next = tokens[idx + 1];
      if (next && /^[A-Z]$/.test(next) && !/^[MF]$/.test(next)) ejemplar = next;
    }
  }

  // NOMBRES y APELLIDO:
  // 1) intento clásico: APELLIDO*NOMBRES*SEXO (con *)
  let apellido: string | null = null;
  let nombres: string | null = null;

  const m1 = s.match(/([A-ZÁÉÍÓÚÑÜ]+)\*([A-ZÁÉÍÓÚÑÜ ]+)\*(?:M|F)\b/);
  if (m1) {
    apellido = toTitle(m1[1]);
    nombres  = toTitle(m1[2].replace(/\s+/g, " ").trim());
  } else {
    // 2) fallback: tomar las palabras antes del token de sexo
    const idxSexo = tokens.findIndex(t => /^[MF]$/.test(t));
    if (idxSexo > 1) {
      const prev = tokens.slice(Math.max(0, idxSexo - 3), idxSexo) // 1 o 2 palabras antes del sexo
        .filter(t => /^[A-ZÁÉÍÓÚÑÜ]+$/.test(t));
      if (prev.length >= 2) {
        apellido = toTitle(prev[prev.length - 2]);
        nombres  = toTitle(prev[prev.length - 1]);
      } else if (prev.length === 1) {
        // al menos algo
        nombres = toTitle(prev[0]);
      }
    }
  }

  // FECHAS
  const fechas = grabDates(s);
  let fechaNacimiento: string | null = null;
  let fechaEmision: string | null = null;
  let fechaVencimiento: string | null = null;

  if (fechas.length) {
    // más antigua = nacimiento; la siguiente (si existe) = emisión; la mayor = vencimiento
    fechaNacimiento = fechas[0] ?? null;
    if (fechas.length >= 2) fechaEmision = fechas[1] ?? null;
    if (fechas.length >= 3) fechaVencimiento = fechas[fechas.length - 1] ?? null;
  }

  return {
    dni,
    apellido,
    nombres,
    sexo,
    ejemplar,
    fechaNacimiento,
    fechaEmision,
    fechaVencimiento,
  };
}

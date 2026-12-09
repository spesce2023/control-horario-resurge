// Lógica pura (sin acceso a base ni a "server-only") para interpretar el
// nombre de un recibo de sueldo y encontrar al empleado que le corresponde.
//
// Formato esperado del archivo:
//   "11.2026 Recibo de sueldo Marina Gordienko Calcagno.pdf"
//   (mes.año, "Recibo de sueldo", nombres y apellidos)

export interface ParsedPayslipFilename {
  month: number; // 1..12
  year: number;
  /** Nombre completo tal como viene en el archivo. */
  fullName: string;
  /** Palabras del nombre, sin tildes y en minúscula (para comparar). */
  tokens: string[];
}

export type ParseResult =
  | ({ ok: true } & ParsedPayslipFilename)
  | { ok: false; reason: string };

export const FILENAME_FORMAT_HINT =
  'Formato esperado: "11.2026 Recibo de sueldo Nombre1 Nombre2 Apellido1 Apellido2.pdf".';

/** Minúsculas y sin tildes/diacríticos, para comparar nombres sin importar cómo se escribieron. */
export function normalizeToken(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function tokenizeName(name: string): string[] {
  return normalizeToken(name)
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

export function parsePayslipFilename(filename: string): ParseResult {
  const trimmed = filename.trim();

  if (!/\.pdf$/i.test(trimmed)) {
    return { ok: false, reason: "El archivo no es un PDF (tiene que terminar en .pdf)." };
  }
  const base = trimmed.replace(/\.pdf$/i, "").trim();

  const match = /^(\d{1,2})\.(\d{4})\s+recibo\s+de\s+sueldo\s+(.+)$/i.exec(base);
  if (!match) {
    return {
      ok: false,
      reason: `El nombre del archivo no tiene el formato esperado. ${FILENAME_FORMAT_HINT}`,
    };
  }

  const month = Number(match[1]);
  const year = Number(match[2]);
  if (month < 1 || month > 12) {
    return { ok: false, reason: `El mes "${match[1]}" del nombre del archivo no es válido (1 a 12).` };
  }
  if (year < 2000 || year > 2100) {
    return { ok: false, reason: `El año "${match[2]}" del nombre del archivo no es válido.` };
  }

  const fullName = match[3].replace(/\s+/g, " ").trim();
  // Solo letras (con o sin tilde), espacios, apóstrofes, puntos y guiones: el
  // nombre termina en cabeceras y mensajes, así que no se aceptan otros símbolos.
  if (!/^[a-z '’.\-]+$/.test(normalizeToken(fullName))) {
    return { ok: false, reason: "El nombre del empleado en el archivo tiene caracteres no válidos." };
  }

  const tokens = tokenizeName(fullName);
  if (tokens.length < 3) {
    return {
      ok: false,
      reason:
        "El nombre del archivo debería incluir al menos un nombre y los dos apellidos del empleado.",
    };
  }

  return { ok: true, month, year, fullName, tokens };
}

export interface EmployeeName {
  id: string;
  fullName: string;
}

export type MatchResult =
  | { kind: "match"; employee: EmployeeName }
  | { kind: "none" }
  | { kind: "ambiguous"; employees: EmployeeName[] };

/**
 * Busca al empleado de un recibo. Regla de negocio: tiene que haber un
 * empleado que tenga los DOS apellidos del recibo y al menos UNO de sus
 * nombres. En el recibo los apellidos son las dos últimas palabras; el resto
 * son nombres. Se ignoran tildes y mayúsculas.
 *
 * Si más de un empleado cumple, solo se elige uno cuando es el único cuyo
 * nombre es idéntico al del recibo; si no, se devuelve "ambiguous" (mejor
 * rechazar que asignarle un recibo a la persona equivocada).
 */
export function matchEmployee(
  receiptTokens: string[],
  employees: EmployeeName[]
): MatchResult {
  if (receiptTokens.length < 3) return { kind: "none" };

  const surnames = receiptTokens.slice(-2);
  const givenNames = receiptTokens.slice(0, -2);

  const candidates = employees.filter((employee) => {
    const tokens = tokenizeName(employee.fullName);
    return (
      surnames.every((s) => tokens.indexOf(s) !== -1) &&
      givenNames.some((g) => tokens.indexOf(g) !== -1)
    );
  });

  if (candidates.length === 0) return { kind: "none" };
  if (candidates.length === 1) return { kind: "match", employee: candidates[0] };

  const receiptKey = receiptTokens.slice().sort().join(" ");
  const exact = candidates.filter(
    (c) => tokenizeName(c.fullName).sort().join(" ") === receiptKey
  );
  if (exact.length === 1) return { kind: "match", employee: exact[0] };

  return { kind: "ambiguous", employees: candidates };
}

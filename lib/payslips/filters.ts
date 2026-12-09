// Parámetros de filtro (?year=2026&month=11) de las pantallas de recibos.

/** Año válido (4 dígitos) o "" (= todos). */
export function parseYearParam(value: string | undefined): string {
  return value && /^\d{4}$/.test(value) ? value : "";
}

/** Mes válido (1 a 12) o "" (= todos). */
export function parseMonthParam(value: string | undefined): string {
  return value && /^(1[0-2]|[1-9])$/.test(value) ? value : "";
}

/** Período más reciente entre los recibos cargados, o null si no hay ninguno. */
export function latestPeriod(
  rows: { year: number; month: number }[]
): { year: number; month: number } | null {
  let latest: { year: number; month: number } | null = null;
  for (const row of rows) {
    if (!latest || row.year * 12 + row.month > latest.year * 12 + latest.month) {
      latest = { year: row.year, month: row.month };
    }
  }
  return latest;
}

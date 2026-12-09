import { MONTH_LABELS } from "@/lib/week";

const selectClass =
  "rounded-lg border border-border bg-white px-2.5 py-1.5 text-[12.5px] text-olive outline-none focus:border-sage focus:ring-2 focus:ring-sage-bg";

/**
 * Filtro por año y mes de los recibos de sueldo. Es un formulario GET común:
 * no necesita JavaScript, el filtro viaja en la URL (?year=2026&month=11).
 * Un valor vacío significa "todos".
 */
export function PayslipFilters({
  years,
  selectedYear,
  selectedMonth,
}: {
  years: number[];
  selectedYear: string;
  selectedMonth: string;
}) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-3 text-[12px]">
      <div>
        <label
          htmlFor="payslip-year"
          className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-secondary"
        >
          Año
        </label>
        <select id="payslip-year" name="year" defaultValue={selectedYear} className={selectClass}>
          <option value="">Todos</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor="payslip-month"
          className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-secondary"
        >
          Mes
        </label>
        <select
          id="payslip-month"
          name="month"
          defaultValue={selectedMonth}
          className={selectClass}
        >
          <option value="">Todos</option>
          {MONTH_LABELS.map((label, i) => (
            <option key={label} value={i + 1}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        className="rounded-lg border border-border bg-white px-4 py-1.5 font-semibold text-olive"
      >
        Filtrar
      </button>
    </form>
  );
}

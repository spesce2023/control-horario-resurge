import { createClient } from "@/lib/supabase/server";
import { MONTH_LABELS, formatDateDisplay, localDateISO } from "@/lib/week";
import { latestPeriod, parseMonthParam, parseYearParam } from "@/lib/payslips/filters";
import { PayslipFilters } from "@/components/payslip-filters";
import { UploadForm } from "./upload-form";
import { DeletePayslipButton } from "./delete-payslip-button";

const linkClass = "text-[11.5px] font-semibold text-sage-dark underline";

export default async function PayslipsAdminPage({
  searchParams,
}: {
  searchParams: { year?: string; month?: string };
}) {
  const supabase = createClient();

  const { data: periodRows } = await supabase.from("payslips").select("year, month");
  const periods = periodRows ?? [];
  const years = Array.from(new Set(periods.map((p) => p.year))).sort((a, b) => b - a);

  // Primera visita (sin filtro en la URL): se muestra el período más reciente,
  // que es lo que se quiere ver justo después de subir los recibos del mes.
  const hasFilter = searchParams.year !== undefined || searchParams.month !== undefined;
  let selectedYear = parseYearParam(searchParams.year);
  let selectedMonth = parseMonthParam(searchParams.month);
  if (!hasFilter) {
    const latest = latestPeriod(periods);
    if (latest) {
      selectedYear = String(latest.year);
      selectedMonth = String(latest.month);
    }
  }

  let query = supabase
    .from("payslips")
    .select("id, employee_id, year, month, original_filename, created_at");
  if (selectedYear) query = query.eq("year", Number(selectedYear));
  if (selectedMonth) query = query.eq("month", Number(selectedMonth));
  const { data: payslipRows } = await query;

  const ids = Array.from(new Set((payslipRows ?? []).map((p) => p.employee_id)));
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name").in("id", ids)
    : { data: [] as { id: string; full_name: string }[] };
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const rows = (payslipRows ?? [])
    .map((p) => ({
      ...p,
      employeeName: nameById.get(p.employee_id) ?? p.employee_id,
      period: `${MONTH_LABELS[p.month - 1]} ${p.year}`,
    }))
    .sort(
      (a, b) =>
        b.year - a.year || b.month - a.month || a.employeeName.localeCompare(b.employeeName)
    );

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-[19px] font-semibold text-olive">Recibos de sueldo</h1>

      <div className="rounded-xl border border-border bg-card p-4 md:p-5">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-sage-dark">
          Subir recibos
        </p>
        <p className="mb-3 text-[12px] leading-relaxed text-secondary">
          Elegí uno o varios archivos PDF (hasta 4 MB cada uno). Cada archivo corresponde a un
          empleado y tiene que llamarse{" "}
          <span className="font-semibold text-olive">
            11.2026 Recibo de sueldo Nombre1 Nombre2 Apellido1 Apellido2.pdf
          </span>
          . El sistema busca al empleado que tenga los dos apellidos y al menos uno de los
          nombres; si no lo encuentra, el archivo se rechaza y te avisa por qué.
        </p>
        <UploadForm />
      </div>

      <div>
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wide text-sage-dark">
          Recibos subidos
        </p>

        <div className="mb-3 rounded-xl border border-border bg-card p-3.5">
          <PayslipFilters
            years={years}
            selectedYear={selectedYear}
            selectedMonth={selectedMonth}
          />
        </div>

        {rows.length === 0 && (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-secondary">
            {periods.length === 0
              ? "Todavía no hay recibos cargados."
              : "No hay recibos para ese período."}
          </p>
        )}

        {rows.length > 0 && (
          <>
            {/* Desktop: tabla */}
            <table className="hidden w-full border-collapse overflow-hidden rounded-[10px] border border-border bg-card text-[12.5px] md:table">
              <thead>
                <tr>
                  {["Empleado", "Período", "Subido el", ""].map((h) => (
                    <th
                      key={h}
                      className="bg-sage-bg px-3 py-2.5 text-left text-[10.5px] font-semibold uppercase tracking-wide text-sage-dark"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-t border-border">
                    <td className="px-3 py-2.5">{p.employeeName}</td>
                    <td className="px-3 py-2.5">{p.period}</td>
                    <td className="px-3 py-2.5 text-secondary">
                      {formatDateDisplay(localDateISO(p.created_at))}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-4">
                        <a
                          href={`/api/payslips/${p.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={linkClass}
                        >
                          Ver
                        </a>
                        <a href={`/api/payslips/${p.id}?download=1`} className={linkClass}>
                          Descargar
                        </a>
                        <DeletePayslipButton
                          id={p.id}
                          label={`${p.employeeName} (${p.period})`}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile: tarjetas */}
            <div className="space-y-2 md:hidden">
              {rows.map((p) => (
                <div key={p.id} className="rounded-[10px] border border-border bg-card p-3">
                  <p className="text-[13px] font-bold text-olive">{p.employeeName}</p>
                  <p className="mt-0.5 text-[12px] text-secondary">
                    {p.period} · subido el {formatDateDisplay(localDateISO(p.created_at))}
                  </p>
                  <div className="mt-2 flex items-center gap-4">
                    <a
                      href={`/api/payslips/${p.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                    >
                      Ver
                    </a>
                    <a href={`/api/payslips/${p.id}?download=1`} className={linkClass}>
                      Descargar
                    </a>
                    <DeletePayslipButton
                      id={p.id}
                      label={`${p.employeeName} (${p.period})`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

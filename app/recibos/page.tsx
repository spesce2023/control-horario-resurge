import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MONTH_LABELS, formatDateDisplay, localDateISO } from "@/lib/week";
import { parseMonthParam, parseYearParam } from "@/lib/payslips/filters";
import { PayslipFilters } from "@/components/payslip-filters";

export const dynamic = "force-dynamic";

const buttonClass =
  "rounded-lg border border-border bg-white px-3.5 py-2 text-[12.5px] font-semibold text-sage-dark";

export default async function MyPayslipsPage({
  searchParams,
}: {
  searchParams: { year?: string; month?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user!.id)
    .single();
  // El dueño no tiene recibos propios: va a la pantalla donde los administra.
  if (profile?.role === "owner") redirect("/admin/recibos");

  // La política de acceso (RLS) ya limita esta consulta a los recibos del
  // propio empleado; el filtro por employee_id es solo explícito.
  const { data: allRows } = await supabase
    .from("payslips")
    .select("year")
    .eq("employee_id", user!.id);
  const years = Array.from(new Set((allRows ?? []).map((p) => p.year))).sort((a, b) => b - a);

  const selectedYear = parseYearParam(searchParams.year);
  const selectedMonth = parseMonthParam(searchParams.month);

  let query = supabase
    .from("payslips")
    .select("id, year, month, created_at")
    .eq("employee_id", user!.id)
    .order("year", { ascending: false })
    .order("month", { ascending: false });
  if (selectedYear) query = query.eq("year", Number(selectedYear));
  if (selectedMonth) query = query.eq("month", Number(selectedMonth));
  const { data: rows } = await query;
  const payslips = rows ?? [];

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-8 pt-6">
      <Link href="/" className="text-[12px] text-secondary underline">
        ← Volver
      </Link>
      <h1 className="mb-4 mt-2 font-serif text-[19px] font-semibold text-olive">
        Mis recibos de sueldo
      </h1>

      <section className="mb-3.5 rounded-2xl border border-border bg-card p-[18px]">
        <PayslipFilters years={years} selectedYear={selectedYear} selectedMonth={selectedMonth} />
      </section>

      {payslips.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-[18px] text-[12.5px] italic text-secondary">
          {allRows && allRows.length > 0
            ? "No hay recibos para ese período."
            : "Todavía no tenés recibos de sueldo cargados."}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {payslips.map((p) => (
            <li
              key={p.id}
              className="rounded-2xl border border-border bg-card p-[18px]"
            >
              <p className="font-serif text-[16px] font-semibold text-olive">
                {MONTH_LABELS[p.month - 1]} {p.year}
              </p>
              <p className="mb-3 text-[11.5px] text-secondary">
                Subido el {formatDateDisplay(localDateISO(p.created_at))}
              </p>
              <div className="flex gap-2.5">
                <a
                  href={`/api/payslips/${p.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass}
                >
                  Ver
                </a>
                <a href={`/api/payslips/${p.id}?download=1`} className={buttonClass}>
                  Descargar
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

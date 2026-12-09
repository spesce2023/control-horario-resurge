import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOwner } from "@/lib/auth/require-owner";
import { logAudit } from "@/lib/audit";
import { matchEmployee, parsePayslipFilename } from "@/lib/payslips/parse";
import { MONTH_LABELS } from "@/lib/week";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024; // límite del bucket y del cuerpo de una request en Vercel
const BUCKET = "payslips";

type UploadResult = { ok: true; employeeName: string; period: string } | { ok: false; error: string };

function fail(error: string): NextResponse<UploadResult> {
  return NextResponse.json({ ok: false, error });
}

/**
 * Sube UN recibo (PDF). El panel manda los archivos de a uno para poder
 * informar el resultado de cada uno por separado (cuáles se subieron y cuáles
 * no, y por qué).
 */
export async function POST(request: Request) {
  const auth = await requireOwner();
  if ("error" in auth) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return fail("No se pudo leer el archivo enviado.");
  }
  if (!(file instanceof File)) return fail("No se recibió ningún archivo.");

  const parsed = parsePayslipFilename(file.name);
  if (!parsed.ok) return fail(parsed.reason);

  if (file.size === 0) return fail("El archivo está vacío.");
  if (file.size > MAX_BYTES) return fail("El archivo pesa más de 4 MB.");

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return fail("El archivo no es un PDF válido.");
  }

  const admin = createAdminClient();

  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id, full_name")
    .eq("role", "employee");
  if (profilesError) return fail("No se pudo consultar a los empleados. Probá de nuevo.");

  const match = matchEmployee(
    parsed.tokens,
    (profiles ?? []).map((p) => ({ id: p.id, fullName: p.full_name }))
  );

  if (match.kind === "none") {
    return fail(
      `No se encontró ningún empleado con los dos apellidos y al menos uno de los nombres de "${parsed.fullName}".`
    );
  }
  if (match.kind === "ambiguous") {
    return fail(
      `Más de un empleado coincide con "${parsed.fullName}" (${match.employees
        .map((e) => e.fullName)
        .join(", ")}). Completá el nombre del empleado para poder distinguirlos.`
    );
  }

  const employee = match.employee;
  const period = `${MONTH_LABELS[parsed.month - 1]} ${parsed.year}`;

  const { data: existing } = await admin
    .from("payslips")
    .select("id")
    .eq("employee_id", employee.id)
    .eq("year", parsed.year)
    .eq("month", parsed.month)
    .maybeSingle();
  if (existing) {
    return fail(
      `${employee.fullName} ya tiene un recibo de ${period}. Eliminá el anterior si querés reemplazarlo.`
    );
  }

  // Ruta única por subida (no por empleado+mes): si el registro falla y hay
  // que limpiar, nunca se pisa ni se borra el archivo de otra subida.
  const filePath = `${employee.id}/${parsed.year}-${String(parsed.month).padStart(2, "0")}-${randomUUID()}.pdf`;

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(filePath, bytes, { contentType: "application/pdf", upsert: false });
  if (uploadError) return fail(`No se pudo guardar el archivo: ${uploadError.message}`);

  const { data: created, error: insertError } = await admin
    .from("payslips")
    .insert({
      employee_id: employee.id,
      year: parsed.year,
      month: parsed.month,
      file_path: filePath,
      original_filename: file.name,
      uploaded_by: auth.userId,
    })
    .select("id")
    .single();

  if (insertError || !created) {
    await admin.storage.from(BUCKET).remove([filePath]);
    // 23505 = unique_violation: otra subida del mismo recibo ganó la carrera.
    if (insertError?.code === "23505") {
      return fail(
        `${employee.fullName} ya tiene un recibo de ${period}. Eliminá el anterior si querés reemplazarlo.`
      );
    }
    return fail(`No se pudo registrar el recibo: ${insertError?.message ?? "error desconocido"}`);
  }

  await logAudit({
    actorId: auth.userId,
    action: "upload",
    entity: "payslip",
    entityId: created.id,
    newValue: {
      employee_id: employee.id,
      year: parsed.year,
      month: parsed.month,
      original_filename: file.name,
    },
  });

  return NextResponse.json<UploadResult>({ ok: true, employeeName: employee.fullName, period });
}

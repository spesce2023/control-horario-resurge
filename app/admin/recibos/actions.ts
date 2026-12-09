"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOwner } from "@/lib/auth/require-owner";
import { logAudit } from "@/lib/audit";

export async function deletePayslip(id: string): Promise<{ error?: string }> {
  const auth = await requireOwner();
  if ("error" in auth) return { error: auth.error };

  const admin = createAdminClient();
  const { data: payslip } = await admin.from("payslips").select("*").eq("id", id).maybeSingle();
  if (!payslip) return { error: "El recibo ya no existe." };

  // Primero el registro (que es lo que ve cada usuario) y después el archivo:
  // si fallara el borrado del archivo solo queda un PDF huérfano en un bucket
  // privado, en vez de un recibo listado que no se puede abrir.
  const { error } = await admin.from("payslips").delete().eq("id", id);
  if (error) return { error: `No se pudo eliminar el recibo: ${error.message}` };

  await admin.storage.from("payslips").remove([payslip.file_path]);

  await logAudit({
    actorId: auth.userId,
    action: "delete",
    entity: "payslip",
    entityId: id,
    oldValue: {
      employee_id: payslip.employee_id,
      year: payslip.year,
      month: payslip.month,
      original_filename: payslip.original_filename,
    },
  });

  revalidatePath("/admin/recibos");
  return {};
}

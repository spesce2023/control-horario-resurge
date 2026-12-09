import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sirve el PDF de un recibo. Lo puede pedir el dueño (cualquiera) o el
 * empleado dueño del recibo (solo el suyo). `?download=1` fuerza la descarga;
 * sin eso se abre en el navegador para verlo.
 *
 * Si el recibo no existe o no es del usuario se responde 404 igual en ambos
 * casos, para no revelar qué recibos existen.
 */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "No autenticado." }, { status: 401 });

  const notFound = () => NextResponse.json({ error: "Recibo no encontrado." }, { status: 404 });
  if (!UUID.test(params.id)) return notFound();

  const admin = createAdminClient();

  const { data: payslip } = await admin
    .from("payslips")
    .select("id, employee_id, year, month, file_path")
    .eq("id", params.id)
    .maybeSingle();
  if (!payslip) return notFound();

  if (payslip.employee_id !== user.id) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (profile?.role !== "owner") return notFound();
  }

  const { data: file, error } = await admin.storage.from("payslips").download(payslip.file_path);
  if (error || !file) {
    return NextResponse.json({ error: "No se pudo obtener el archivo." }, { status: 500 });
  }

  const { data: owner } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", payslip.employee_id)
    .single();

  const month = String(payslip.month).padStart(2, "0");
  // Se saca lo que no puede ir en un nombre de archivo y se codifica según
  // RFC 5987 (filename*), que además conserva tildes y ñ.
  const safeName = (owner?.full_name ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  const downloadName = `${month}.${payslip.year} Recibo de sueldo${safeName ? ` ${safeName}` : ""}.pdf`;
  const encodedName = encodeURIComponent(downloadName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );

  const disposition = new URL(request.url).searchParams.get("download") === "1" ? "attachment" : "inline";

  return new NextResponse(await file.arrayBuffer(), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="recibo-${payslip.year}-${month}.pdf"; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

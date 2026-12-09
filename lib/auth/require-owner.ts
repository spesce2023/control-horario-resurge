import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Valida que haya sesión y que el usuario sea dueño. Para Route Handlers y
 * Server Actions que no pueden apoyarse solo en el middleware (por ejemplo
 * los de recibos de sueldo, que manejan datos sensibles).
 */
export async function requireOwner(): Promise<
  { userId: string } | { error: string; status: 401 | 403 }
> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "No autenticado.", status: 401 };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "owner") return { error: "No autorizado.", status: 403 };

  return { userId: user.id };
}

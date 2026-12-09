"use client";

import { useState, useTransition } from "react";
import { deletePayslip } from "./actions";

export function DeletePayslipButton({ id, label }: { id: string; label: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <span className="inline-block text-right">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          if (
            !window.confirm(
              `¿Eliminar el recibo de ${label}? Esta acción no se puede deshacer y el empleado dejará de verlo.`
            )
          ) {
            return;
          }
          setError(null);
          startTransition(async () => {
            const result = await deletePayslip(id);
            if (result?.error) setError(result.error);
          });
        }}
        className="text-[11.5px] font-semibold text-danger disabled:opacity-50"
      >
        {isPending ? "Eliminando…" : "Eliminar"}
      </button>
      {error && <span className="block text-[11px] text-danger">{error}</span>}
    </span>
  );
}

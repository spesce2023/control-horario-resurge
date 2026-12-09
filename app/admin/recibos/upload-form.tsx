"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

interface Item {
  filename: string;
  ok: boolean;
  detail: string;
}

export function UploadForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(0);
  const [items, setItems] = useState<Item[] | null>(null);

  // Los archivos se mandan de a uno: así cada recibo tiene su propio
  // resultado (subido / rechazado y por qué) y el tamaño total de la subida
  // no está limitado por el de una sola request.
  async function uploadOne(file: File): Promise<Item> {
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch("/api/payslips/upload", { method: "POST", body });
      if (res.redirected) {
        return { filename: file.name, ok: false, detail: "Tu sesión venció. Volvé a ingresar." };
      }
      const json = await res.json().catch(() => null);
      if (json?.ok) {
        return { filename: file.name, ok: true, detail: `${json.employeeName} — ${json.period}` };
      }
      return {
        filename: file.name,
        ok: false,
        detail:
          json?.error ??
          (res.status === 413
            ? "El archivo es demasiado grande."
            : "Error inesperado al subir el archivo."),
      };
    } catch {
      return {
        filename: file.name,
        ok: false,
        detail: "No se pudo conectar con el servidor. Revisá tu conexión.",
      };
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (files.length === 0 || uploading) return;

    setUploading(true);
    setItems(null);
    setDone(0);

    const results: Item[] = [];
    for (const file of files) {
      results.push(await uploadOne(file));
      setDone(results.length);
    }

    setItems(results);
    setFiles([]);
    if (inputRef.current) inputRef.current.value = "";
    setUploading(false);
    router.refresh();
  }

  const succeeded = (items ?? []).filter((i) => i.ok);
  const failed = (items ?? []).filter((i) => !i.ok);

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          disabled={uploading}
          onChange={(e) => {
            setItems(null);
            setFiles(Array.from(e.target.files ?? []));
          }}
          className="block w-full text-[12.5px] text-olive file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-sage-bg file:px-3 file:py-2 file:text-[12.5px] file:font-semibold file:text-sage-dark disabled:opacity-50"
        />

        {files.length > 0 && !uploading && (
          <p className="text-[12px] text-secondary">
            {files.length === 1 ? "1 archivo seleccionado" : `${files.length} archivos seleccionados`}
          </p>
        )}

        <button
          type="submit"
          disabled={files.length === 0 || uploading}
          className="w-full rounded-lg bg-sage px-4 py-2.5 text-[12.5px] font-bold text-white hover:bg-sage-dark disabled:opacity-50 sm:w-auto"
        >
          {uploading ? `Subiendo ${done} de ${files.length}…` : "Subir recibos"}
        </button>
      </form>

      {items && (
        <div role="status" className="space-y-2.5">
          {succeeded.length > 0 && (
            <div className="rounded-lg bg-sage-bg px-3 py-2.5 text-[12px] text-sage-dark">
              <p className="font-bold">
                ✓{" "}
                {succeeded.length === 1
                  ? "1 recibo se subió correctamente"
                  : `${succeeded.length} recibos se subieron correctamente`}
              </p>
              <ul className="mt-1 space-y-0.5">
                {succeeded.map((i, idx) => (
                  <li key={`${i.filename}-${idx}`}>{i.detail}</li>
                ))}
              </ul>
            </div>
          )}

          {failed.length > 0 && (
            <div className="rounded-lg bg-danger-bg px-3 py-2.5 text-[12px] text-danger">
              <p className="font-bold">
                ✗{" "}
                {failed.length === 1
                  ? "1 archivo no se pudo subir"
                  : `${failed.length} archivos no se pudieron subir`}
              </p>
              <ul className="mt-1 space-y-1.5">
                {failed.map((i, idx) => (
                  <li key={`${i.filename}-${idx}`}>
                    <span className="font-semibold">{i.filename}</span>
                    <br />
                    {i.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { WEEKDAY_LABELS, formatHours } from "@/lib/week";
import { computeTotalHours, hasOverlappingBlocks } from "@/lib/schedule";
import type { ScheduleDay } from "@/lib/supabase/types";

interface Block {
  start: string;
  end: string;
}

interface DayState {
  enabled: boolean;
  blocks: Block[];
}

const EMPTY_BLOCK: Block = { start: "09:00", end: "17:00" };

/** Agrupa los tramos por weekday: un mismo día puede tener varios (horario cortado, ej. 08-15 y 19-21). */
function toDayStates(days: ScheduleDay[]): DayState[] {
  return Array.from({ length: 7 }, (_, i) => {
    const weekday = i + 1;
    const found = days.filter((d) => d.weekday === weekday);
    return found.length > 0
      ? { enabled: true, blocks: found.map((d) => ({ start: d.start, end: d.end })) }
      : { enabled: false, blocks: [{ ...EMPTY_BLOCK }] };
  });
}

export function ScheduleDaysEditor({
  initialDays,
  onSave,
  saveLabel,
  variant = "primary",
}: {
  initialDays: ScheduleDay[];
  onSave: (days: ScheduleDay[]) => Promise<{ error?: string } | void>;
  saveLabel: string;
  variant?: "primary" | "secondary";
}) {
  const [days, setDays] = useState<DayState[]>(toDayStates(initialDays));
  const [openIndex, setOpenIndex] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentDays: ScheduleDay[] = days.flatMap((d, i) =>
    d.enabled ? d.blocks.map((b) => ({ weekday: i + 1, start: b.start, end: b.end })) : []
  );

  const totalHours = computeTotalHours(currentDays);
  const overlapping = hasOverlappingBlocks(currentDays);

  function update(i: number, patch: Partial<DayState>) {
    setDays((prev) => prev.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  }

  function updateBlock(i: number, blockIndex: number, patch: Partial<Block>) {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === i
          ? { ...d, blocks: d.blocks.map((b, bi) => (bi === blockIndex ? { ...b, ...patch } : b)) }
          : d
      )
    );
  }

  function addBlock(i: number) {
    setDays((prev) =>
      prev.map((d, idx) => (idx === i ? { ...d, blocks: [...d.blocks, { ...EMPTY_BLOCK }] } : d))
    );
  }

  function removeBlock(i: number, blockIndex: number) {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === i ? { ...d, blocks: d.blocks.filter((_, bi) => bi !== blockIndex) } : d
      )
    );
  }

  function toggleOpen(i: number) {
    setOpenIndex((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function handleSave() {
    if (overlapping) {
      setMessage("Hay tramos superpuestos en el mismo día. Corregilos antes de guardar.");
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await onSave(currentDays);
      setMessage(result?.error ?? `Guardado. Total sugerido: ${formatHours(totalHours)}.`);
    });
  }

  const buttonClass =
    variant === "primary"
      ? "bg-sage text-white hover:bg-sage-dark"
      : "border border-border bg-white text-olive";

  function blockLabel(blocks: Block[]) {
    return blocks.map((b) => `${b.start}–${b.end}`).join(", ");
  }

  return (
    <div>
      {message && (
        <p className={`mb-3 text-[12px] ${overlapping ? "font-semibold text-danger" : "text-secondary"}`}>
          {message}
        </p>
      )}

      {/* Desktop: filas horizontales, con tramos apilados dentro de cada día */}
      <div className="hidden md:block">
        {WEEKDAY_LABELS.map((label, i) => (
          <div key={label} className="border-b border-border py-2 last:border-b-0">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={days[i].enabled}
                onChange={(e) => update(i, { enabled: e.target.checked })}
                className="h-4 w-4 flex-none accent-sage"
              />
              <span
                className={`w-[72px] flex-none text-[12.5px] font-bold ${
                  days[i].enabled ? "text-olive" : "font-medium text-secondary"
                }`}
              >
                {label}
              </span>
              <div className="flex flex-col gap-1.5">
                {days[i].blocks.map((b, bi) => (
                  <div key={bi} className="flex items-center gap-2">
                    <input
                      type="time"
                      disabled={!days[i].enabled}
                      value={b.start}
                      onChange={(e) => updateBlock(i, bi, { start: e.target.value })}
                      className="w-[84px] rounded-md border border-border bg-white px-2 py-1.5 text-[12px] text-olive disabled:bg-[#F1ECE0] disabled:text-[#B8AF9E]"
                    />
                    <span className="text-[11px] text-secondary">a</span>
                    <input
                      type="time"
                      disabled={!days[i].enabled}
                      value={b.end}
                      onChange={(e) => updateBlock(i, bi, { end: e.target.value })}
                      className="w-[84px] rounded-md border border-border bg-white px-2 py-1.5 text-[12px] text-olive disabled:bg-[#F1ECE0] disabled:text-[#B8AF9E]"
                    />
                    {days[i].enabled && days[i].blocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeBlock(i, bi)}
                        className="text-[11px] text-secondary underline"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                ))}
                {days[i].enabled && (
                  <button
                    type="button"
                    onClick={() => addBlock(i)}
                    className="self-start text-[11px] font-semibold text-sage-dark underline"
                  >
                    + Agregar tramo (horario cortado)
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Mobile: acordeón colapsable por día */}
      <div className="space-y-1.5 md:hidden">
        {WEEKDAY_LABELS.map((label, i) => {
          const isOpen = openIndex.has(i);
          return (
            <div key={label} className="overflow-hidden rounded-[10px] border border-border bg-white">
              <button
                type="button"
                onClick={() => toggleOpen(i)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left"
              >
                <span
                  className={`text-[13px] font-bold ${
                    days[i].enabled ? "text-olive" : "font-semibold text-secondary"
                  }`}
                >
                  {label}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-secondary">
                  {days[i].enabled ? blockLabel(days[i].blocks) : "Libre"}
                  <span>{isOpen ? "▾" : "▸"}</span>
                </span>
              </button>
              {isOpen && (
                <div className="space-y-2 border-t border-border bg-card px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={days[i].enabled}
                      onChange={(e) => update(i, { enabled: e.target.checked })}
                      className="h-4 w-4 flex-none accent-sage"
                    />
                    <span className="text-[11px] text-secondary">Trabaja este día</span>
                  </div>
                  {days[i].blocks.map((b, bi) => (
                    <div key={bi} className="flex items-center gap-2">
                      <input
                        type="time"
                        disabled={!days[i].enabled}
                        value={b.start}
                        onChange={(e) => updateBlock(i, bi, { start: e.target.value })}
                        className="w-[84px] rounded-md border border-border bg-white px-2 py-1.5 text-[12px] text-olive disabled:bg-[#F1ECE0] disabled:text-[#B8AF9E]"
                      />
                      <span className="text-[11px] text-secondary">a</span>
                      <input
                        type="time"
                        disabled={!days[i].enabled}
                        value={b.end}
                        onChange={(e) => updateBlock(i, bi, { end: e.target.value })}
                        className="w-[84px] rounded-md border border-border bg-white px-2 py-1.5 text-[12px] text-olive disabled:bg-[#F1ECE0] disabled:text-[#B8AF9E]"
                      />
                      {days[i].enabled && days[i].blocks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBlock(i, bi)}
                          className="text-[11px] text-secondary underline"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  ))}
                  {days[i].enabled && (
                    <button
                      type="button"
                      onClick={() => addBlock(i)}
                      className="text-[11px] font-semibold text-sage-dark underline"
                    >
                      + Agregar tramo (horario cortado)
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-3.5 flex flex-col gap-3 border-t border-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-secondary">
            Total sugerido
          </div>
          <div className="font-serif text-[16px] font-semibold text-olive">
            {formatHours(totalHours)}/semana
          </div>
        </div>
        <button
          type="button"
          disabled={isPending}
          onClick={handleSave}
          className={`w-full rounded-lg px-4 py-2.5 text-[12.5px] font-bold disabled:opacity-50 sm:w-auto ${buttonClass}`}
        >
          {isPending ? "Guardando…" : saveLabel}
        </button>
      </div>
    </div>
  );
}

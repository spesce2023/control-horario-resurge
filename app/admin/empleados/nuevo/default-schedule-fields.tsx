"use client";

import { useState } from "react";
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

const INITIAL_DAYS: DayState[] = Array.from({ length: 7 }, () => ({
  enabled: false,
  blocks: [{ ...EMPTY_BLOCK }],
}));

export function DefaultScheduleFields() {
  const [days, setDays] = useState<DayState[]>(INITIAL_DAYS);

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

  return (
    <div>
      <input type="hidden" name="defaultSchedule" value={JSON.stringify(currentDays)} />

      <div>
        {WEEKDAY_LABELS.map((label, i) => (
          <div
            key={label}
            className="border-b border-border py-1.5 last:border-b-0"
          >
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

      {overlapping && (
        <p className="mt-2 text-[12px] font-semibold text-danger">
          Hay tramos superpuestos en el mismo día. Corregilos antes de guardar.
        </p>
      )}
      <p className="mt-2 text-[12px] font-semibold text-olive">
        Total configurado: {formatHours(totalHours)}/semana
      </p>
    </div>
  );
}

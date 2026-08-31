import { describe, expect, it } from "vitest";
import { formatDateDisplay, formatHours, formatHoursMinutes, weekdayLabel } from "@/lib/week";

describe("formatDateDisplay", () => {
  it("convierte yyyy-MM-dd a dd-MM-yyyy", () => {
    expect(formatDateDisplay("2026-06-29")).toBe("29-06-2026");
    expect(formatDateDisplay("2026-07-05")).toBe("05-07-2026");
  });
});

describe("weekdayLabel", () => {
  it("devuelve el nombre del día en español", () => {
    expect(weekdayLabel("2026-06-29")).toBe("Lunes");
    expect(weekdayLabel("2026-07-21")).toBe("Martes");
    expect(weekdayLabel("2026-07-05")).toBe("Domingo");
  });
});

describe("formatHoursMinutes", () => {
  it("omite los minutos cuando son exactos", () => {
    expect(formatHoursMinutes(0)).toBe("0h");
    expect(formatHoursMinutes(120)).toBe("2h");
  });

  it("muestra horas y minutos cuando hay resto", () => {
    expect(formatHoursMinutes(160)).toBe("2h 40m");
    expect(formatHoursMinutes(61)).toBe("1h 1m");
  });

  it("redondea minutos fraccionarios antes de formatear", () => {
    expect(formatHoursMinutes(159.6)).toBe("2h 40m");
  });

  it("maneja valores negativos con el signo antes de las horas", () => {
    expect(formatHoursMinutes(-160)).toBe("-2h 40m");
    expect(formatHoursMinutes(-120)).toBe("-2h");
    expect(formatHoursMinutes(-1)).toBe("-0h 1m");
  });
});

describe("formatHours", () => {
  it("convierte horas decimales a formato Xh Ym", () => {
    // Caso real reportado: 7.13h (decimal) representa en verdad 7h 8m.
    expect(formatHours(7.13)).toBe("7h 8m");
    expect(formatHours(8.17)).toBe("8h 10m");
    expect(formatHours(2)).toBe("2h");
  });

  it("maneja saldos negativos", () => {
    expect(formatHours(-2.5)).toBe("-2h 30m");
  });
});

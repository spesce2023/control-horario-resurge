import { describe, expect, it } from "vitest";
import { latestPeriod, parseMonthParam, parseYearParam } from "@/lib/payslips/filters";

describe("parseYearParam / parseMonthParam", () => {
  it("acepta valores válidos", () => {
    expect(parseYearParam("2026")).toBe("2026");
    expect(parseMonthParam("1")).toBe("1");
    expect(parseMonthParam("12")).toBe("12");
  });

  it("descarta valores inválidos o vacíos (= todos)", () => {
    expect(parseYearParam(undefined)).toBe("");
    expect(parseYearParam("")).toBe("");
    expect(parseYearParam("26")).toBe("");
    expect(parseYearParam("2026; drop")).toBe("");
    expect(parseMonthParam("0")).toBe("");
    expect(parseMonthParam("13")).toBe("");
    expect(parseMonthParam("abc")).toBe("");
  });
});

describe("latestPeriod", () => {
  it("devuelve el año/mes más reciente", () => {
    expect(
      latestPeriod([
        { year: 2026, month: 11 },
        { year: 2025, month: 12 },
        { year: 2026, month: 3 },
      ])
    ).toEqual({ year: 2026, month: 11 });
  });

  it("es null sin recibos", () => {
    expect(latestPeriod([])).toBeNull();
  });
});

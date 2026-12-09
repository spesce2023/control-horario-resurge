import { describe, expect, it } from "vitest";
import { matchEmployee, parsePayslipFilename, tokenizeName } from "@/lib/payslips/parse";

function parseOk(filename: string) {
  const result = parsePayslipFilename(filename);
  if (!result.ok) throw new Error(`Se esperaba un nombre válido: ${result.reason}`);
  return result;
}

describe("parsePayslipFilename", () => {
  it("interpreta el ejemplo del formato", () => {
    const r = parseOk("11.2026 Recibo de sueldo Marina Gordienko Calcagno.pdf");
    expect(r.month).toBe(11);
    expect(r.year).toBe(2026);
    expect(r.fullName).toBe("Marina Gordienko Calcagno");
    expect(r.tokens).toEqual(["marina", "gordienko", "calcagno"]);
  });

  it("acepta mes de un solo dígito, extensión en mayúscula y espacios de más", () => {
    const r = parseOk("3.2027  recibo DE sueldo   Ana  Maria Perez Gomez.PDF");
    expect(r.month).toBe(3);
    expect(r.year).toBe(2027);
    expect(r.tokens).toEqual(["ana", "maria", "perez", "gomez"]);
  });

  it("acepta nombres con tildes y ñ", () => {
    const r = parseOk("05.2026 Recibo de sueldo Ignacio Burgueño Núñez.pdf");
    expect(r.tokens).toEqual(["ignacio", "burgueno", "nunez"]);
  });

  it("rechaza archivos que no son .pdf", () => {
    const r = parsePayslipFilename("11.2026 Recibo de sueldo Marina Gordienko Calcagno.docx");
    expect(r.ok).toBe(false);
  });

  it("rechaza nombres sin el formato esperado", () => {
    expect(parsePayslipFilename("recibo marina.pdf").ok).toBe(false);
    expect(parsePayslipFilename("2026.11 Recibo de sueldo Marina Gordienko Calcagno.pdf").ok).toBe(
      false
    );
    expect(parsePayslipFilename("Recibo de sueldo Marina Gordienko Calcagno.pdf").ok).toBe(false);
  });

  it("rechaza mes o año fuera de rango", () => {
    expect(parsePayslipFilename("13.2026 Recibo de sueldo Marina Gordienko Calcagno.pdf").ok).toBe(
      false
    );
    expect(parsePayslipFilename("00.2026 Recibo de sueldo Marina Gordienko Calcagno.pdf").ok).toBe(
      false
    );
    expect(parsePayslipFilename("11.1999 Recibo de sueldo Marina Gordienko Calcagno.pdf").ok).toBe(
      false
    );
  });

  it("rechaza nombres con menos de un nombre y dos apellidos", () => {
    const r = parsePayslipFilename("11.2026 Recibo de sueldo Marina Gordienko.pdf");
    expect(r.ok).toBe(false);
  });

  it("rechaza caracteres raros en el nombre", () => {
    expect(
      parsePayslipFilename('11.2026 Recibo de sueldo Marina <b>Gordienko</b> Calcagno.pdf').ok
    ).toBe(false);
    expect(
      parsePayslipFilename("11.2026 Recibo de sueldo Marina/Gordienko Calcagno.pdf").ok
    ).toBe(false);
  });
});

const employees = [
  { id: "1", fullName: "Agustina Sainz Etchecopar" },
  { id: "2", fullName: "Camila Abigail Osorio Ruiz Diaz" },
  { id: "3", fullName: "Facundo Ismael Osorio Marque" },
  { id: "4", fullName: "Sabrina González Reyes" },
  { id: "5", fullName: "Federico González" },
  { id: "6", fullName: "Marina Gordienko Calcagno" },
];

describe("matchEmployee", () => {
  it("encuentra al empleado con nombre y apellidos completos", () => {
    const r = matchEmployee(tokenizeName("Marina Gordienko Calcagno"), employees);
    expect(r).toEqual({ kind: "match", employee: employees[5] });
  });

  it("ignora tildes y mayúsculas (Gonzalez vs González)", () => {
    const r = matchEmployee(tokenizeName("SABRINA GONZALEZ REYES"), employees);
    expect(r).toEqual({ kind: "match", employee: employees[3] });
  });

  it("maneja apellidos compuestos (Ruiz Diaz)", () => {
    const r = matchEmployee(tokenizeName("Camila Abigail Osorio Ruiz Diaz"), employees);
    expect(r).toEqual({ kind: "match", employee: employees[1] });
  });

  it("alcanza con que el empleado tenga solo uno de los nombres del recibo", () => {
    const solo = [{ id: "9", fullName: "Camila Osorio Ruiz Diaz" }];
    const r = matchEmployee(tokenizeName("Camila Abigail Osorio Ruiz Diaz"), solo);
    expect(r.kind).toBe("match");
  });

  it("no encuentra a nadie si falta alguno de los dos apellidos", () => {
    // El empleado cargado solo tiene "Osorio": le falta "Marque".
    const parcial = [{ id: "9", fullName: "Facundo Osorio" }];
    expect(matchEmployee(tokenizeName("Facundo Ismael Osorio Marque"), parcial)).toEqual({
      kind: "none",
    });
  });

  it("no encuentra a nadie si no coincide ningún nombre", () => {
    const r = matchEmployee(tokenizeName("Lucia Gonzalez Reyes"), employees);
    expect(r).toEqual({ kind: "none" });
  });

  it("no confunde a dos personas con el mismo apellido", () => {
    // Federico González no tiene "Reyes" ni "Sabrina": no debe coincidir.
    const r = matchEmployee(tokenizeName("Sabrina Gonzalez Reyes"), [employees[4]]);
    expect(r).toEqual({ kind: "none" });
  });

  it("devuelve ambiguo si hay dos candidatos y ninguno es idéntico", () => {
    const dup = [
      { id: "a", fullName: "Maria Perez Gomez" },
      { id: "b", fullName: "Maria Lucia Perez Gomez" },
    ];
    const r = matchEmployee(tokenizeName("Maria Jose Perez Gomez"), dup);
    expect(r.kind).toBe("ambiguous");
  });

  it("si hay dos candidatos pero uno es idéntico al recibo, elige ese", () => {
    const dup = [
      { id: "a", fullName: "Maria Perez Gomez" },
      { id: "b", fullName: "Maria Lucia Perez Gomez" },
    ];
    const r = matchEmployee(tokenizeName("Maria Lucia Perez Gomez"), dup);
    expect(r).toEqual({ kind: "match", employee: dup[1] });
  });

  it("sin nombre y dos apellidos no hay coincidencia", () => {
    expect(matchEmployee(["gordienko", "calcagno"], employees)).toEqual({ kind: "none" });
  });
});

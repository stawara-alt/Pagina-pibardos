import { describe, expect, it } from "vitest";
import { anioDelPeriodo, enlace, leerPeriodo, periodoAnio, periodoMes, type Filtros } from "./navegacion";

const porDefecto = periodoAnio(2026);

describe("leerPeriodo", () => {
  it("entiende año, mes, histórico y reinicio", () => {
    expect(leerPeriodo("2025", porDefecto, false)).toEqual({ clave: "2025", tipo: "anio", anio: 2025 });
    expect(leerPeriodo("2026-03", porDefecto, false)).toEqual({ clave: "2026-03", tipo: "mes", anio: 2026, mes: 3 });
    expect(leerPeriodo("todo", porDefecto, false)).toEqual({ clave: "todo", tipo: "historico" });
    expect(leerPeriodo("reinicio", porDefecto, true)).toEqual({ clave: "reinicio", tipo: "reinicio" });
  });

  it("si no sirve, usa el de por defecto", () => {
    for (const t of [undefined, "", "hola", "2026-13", "1999", "reinicio"]) {
      expect(leerPeriodo(t, porDefecto, false)).toEqual(porDefecto);
    }
  });

  it("el año de un histórico es el actual (para cumples)", () => {
    expect(anioDelPeriodo(periodoMes(2025, 4), 2026)).toBe(2025);
    expect(anioDelPeriodo({ clave: "todo", tipo: "historico" }, 2026)).toBe(2026);
  });
});

describe("enlace", () => {
  const f: Filtros = { vista: "tabla", periodo: porDefecto, porDefecto: "2026", tipo: null };
  it("no pone en la URL lo que es por defecto", () => {
    expect(enlace(f, {})).toBe("/estadisticas");
    expect(enlace(f, { periodo: "todo" })).toBe("/estadisticas?periodo=todo");
    expect(enlace({ ...f, periodo: periodoMes(2026, 11) }, { vista: "premios" })).toBe("/estadisticas?ver=premios&periodo=2026-11");
    expect(enlace(f, { tipo: "cena" })).toBe("/estadisticas?tipo=cena");
  });
});

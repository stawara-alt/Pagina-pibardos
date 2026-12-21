import { describe, expect, it } from "vitest";
import { faseSalida, horaDeReferencia, horariosSalida, partesDe, tramosDe } from "./salida";
import { desdeInputs } from "./time";

const h = (fecha: string, hora: string) => desdeInputs(fecha, hora);
const previa = h("2026-12-11", "23:00");
const boliche = h("2026-12-12", "01:30");

describe("faseSalida", () => {
  it("previa → yendo → boliche", () => {
    expect(faseSalida({ anfitrion_id: "facu" })).toBe("previa");
    expect(faseSalida({ anfitrion_id: "facu", fin_previa: h("2026-12-12", "01:10") })).toBe("en_camino");
    expect(faseSalida({ anfitrion_id: "facu", fin_previa: h("2026-12-12", "01:10"), inicio_boliche: boliche })).toBe("boliche");
  });
  it("sin previa, siempre boliche", () => {
    expect(faseSalida({ anfitrion_id: null })).toBe("boliche");
  });
});

describe("partesDe", () => {
  it("lo marcado manda", () => {
    expect(partesDe({ anfitrion_id: "facu" }, { llegada: previa, previa: true, boliche: false })).toEqual({
      previa: true,
      boliche: false,
    });
  });
  it("sin marcar: el que llegó a la hora del boliche fue directo", () => {
    expect(partesDe({ anfitrion_id: "facu" }, { llegada: boliche, llegada_boliche: boliche })).toEqual({
      previa: false,
      boliche: true,
    });
    expect(partesDe({ anfitrion_id: "facu" }, { llegada: previa })).toEqual({ previa: true, boliche: true });
  });
  it("sin previa: todos del boliche", () => {
    expect(partesDe({ anfitrion_id: null }, { llegada: boliche, previa: true })).toEqual({ previa: false, boliche: true });
  });
});

describe("horaDeReferencia", () => {
  it("la previa o, si fue directo, el boliche", () => {
    expect(horaDeReferencia({ hora_citada: previa, hora_boliche: boliche }, true)).toBe(previa);
    expect(horaDeReferencia({ hora_citada: previa, hora_boliche: boliche }, false)).toBe(boliche);
    expect(horaDeReferencia({ hora_citada: previa, hora_boliche: null }, false)).toBe(previa);
  });
});

describe("tramos y horarios", () => {
  const e = {
    anfitrion_id: "facu",
    hora_citada: previa,
    fin_previa: h("2026-12-12", "01:10"),
    inicio_boliche: h("2026-12-12", "01:40"),
    hora_pinche: h("2026-12-12", "05:40"),
  };
  it("el que hizo las dos: previa hasta que se fueron, boliche desde que entraron", () => {
    const t = tramosDe(
      e,
      {
        llegada: h("2026-12-11", "23:20"),
        llegada_boliche: e.inicio_boliche,
        salida: h("2026-12-12", "05:00"),
        previa: true,
        boliche: true,
      },
      false,
    );
    expect(t.previa).toEqual({ desde: h("2026-12-11", "23:20"), hasta: e.fin_previa });
    expect(t.boliche).toEqual({ desde: e.inicio_boliche, hasta: h("2026-12-12", "05:00") });
  });
  it("solo previa y solo boliche", () => {
    const soloPrevia = tramosDe(e, { llegada: previa, salida: h("2026-12-12", "00:30"), previa: true, boliche: false }, false);
    expect(soloPrevia.previa?.hasta).toEqual(h("2026-12-12", "00:30"));
    expect(soloPrevia.boliche).toBeNull();
    const directo = tramosDe(
      e,
      { llegada: boliche, llegada_boliche: boliche, salida: null, salida_automatica: true, previa: false, boliche: true },
      false,
    );
    expect(directo.previa).toBeNull();
    expect(directo.boliche).toEqual({ desde: boliche, hasta: e.hora_pinche });
  });
  it("el de la previa arranca a la hora de la previa", () => {
    const t = tramosDe(e, { llegada: previa, salida: e.hora_pinche, previa: true, boliche: true }, true);
    expect(t.previa?.desde).toEqual(previa);
    expect(t.boliche?.desde).toEqual(e.inicio_boliche);
  });
  it("horarios de cada parte", () => {
    expect(horariosSalida(e, [])).toEqual({
      previa: { desde: previa, hasta: e.fin_previa },
      boliche: { desde: e.inicio_boliche, hasta: e.hora_pinche },
    });
    const sinPrevia = { ...e, anfitrion_id: null, fin_previa: null, inicio_boliche: null, hora_citada: boliche };
    expect(horariosSalida(sinPrevia, [{ llegada: h("2026-12-12", "01:50"), salida: null }])).toEqual({
      previa: null,
      boliche: { desde: h("2026-12-12", "01:50"), hasta: e.hora_pinche },
    });
  });
});

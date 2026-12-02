import { describe, expect, it } from "vitest";
import {
  desdeInputs,
  horaDesdeMediodia,
  mesDe,
  minutosDesdeMediodia,
  diaCorto,
  duracion,
  hora,
  inputFecha,
  inputHora,
  minutosEntre,
  proximoCumple,
  rangoAnio,
  rangoMes,
} from "./time";

describe("desdeInputs", () => {
  it("interpreta la fecha y hora como hora argentina (UTC-3)", () => {
    expect(desdeInputs("2026-12-12", "21:30").toISOString()).toBe("2026-12-13T00:30:00.000Z");
  });

  it("ida y vuelta con los inputs", () => {
    const d = desdeInputs("2026-01-01", "00:15");
    expect(inputFecha(d)).toBe("2026-01-01");
    expect(inputHora(d)).toBe("00:15");
  });

  it("rechaza fechas inexistentes y horas inválidas", () => {
    expect(() => desdeInputs("2026-02-30", "21:00")).toThrow();
    expect(() => desdeInputs("2026-12-12", "25:00")).toThrow();
    expect(() => desdeInputs("12/12/2026", "21:00")).toThrow();
  });
});

describe("formatos", () => {
  it("muestra día y hora en Buenos Aires aunque el instante sea del día siguiente en UTC", () => {
    const d = new Date("2026-12-12T00:30:00Z"); // viernes 11/12 21:30 en Argentina
    expect(diaCorto(d)).toBe("viernes 11/12");
    expect(hora(d)).toBe("21:30");
  });

  it("duracion", () => {
    expect(duracion(23)).toBe("23 min");
    expect(duracion(70)).toBe("1 h 10 min");
    expect(duracion(120)).toBe("2 h");
    expect(duracion(-70)).toBe("1 h 10 min");
  });

  it("minutosEntre cruzando la medianoche", () => {
    const a = desdeInputs("2026-12-12", "23:50");
    const b = desdeInputs("2026-12-13", "00:20");
    expect(minutosEntre(a, b)).toBe(30);
    expect(minutosEntre(b, a)).toBe(-30);
  });
});

describe("proximoCumple", () => {
  const hoy = desdeInputs("2026-11-30", "23:30"); // en UTC ya es 1/12

  it("cuenta días según el calendario argentino", () => {
    expect(proximoCumple("2000-12-01", hoy)).toEqual({ fecha: "2026-12-01", dias: 1 });
  });

  it("hoy es 0 días", () => {
    expect(proximoCumple("2000-11-30", hoy)).toEqual({ fecha: "2026-11-30", dias: 0 });
  });

  it("si ya pasó, es el del año que viene", () => {
    expect(proximoCumple("2000-03-10", hoy).fecha).toBe("2027-03-10");
  });

  it("29 de febrero se festeja el 28 en años no bisiestos", () => {
    expect(proximoCumple("2000-02-29", hoy).fecha).toBe("2027-02-28");
    expect(proximoCumple("2000-02-29", desdeInputs("2027-03-01", "10:00")).fecha).toBe("2028-02-29");
  });
});

describe("rangoAnio", () => {
  it("empieza y termina a la medianoche argentina", () => {
    const { desde, hasta } = rangoAnio(2026);
    expect(desde.toISOString()).toBe("2026-01-01T03:00:00.000Z");
    expect(hasta.toISOString()).toBe("2027-01-01T03:00:00.000Z");
  });
});

describe("rangoMes", () => {
  it("de la medianoche argentina del 1 a la del 1 del mes siguiente (diciembre pasa de año)", () => {
    const nov = rangoMes(2026, 11);
    expect(nov.desde.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(nov.hasta.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(rangoMes(2026, 12).hasta.toISOString()).toBe("2027-01-01T03:00:00.000Z");
  });
});

describe("hora promedio cruzando la medianoche", () => {
  it("23:50 y 00:10 promedian 00:00", () => {
    const a = minutosDesdeMediodia(desdeInputs("2026-12-11", "23:50"));
    const b = minutosDesdeMediodia(desdeInputs("2026-12-12", "00:10"));
    expect(horaDesdeMediodia((a + b) / 2)).toBe("00:00");
  });

  it("ida y vuelta", () => {
    expect(horaDesdeMediodia(minutosDesdeMediodia(desdeInputs("2026-06-01", "21:37")))).toBe("21:37");
    expect(horaDesdeMediodia(minutosDesdeMediodia(desdeInputs("2026-06-01", "12:00")))).toBe("12:00");
  });

  it("mesDe usa el mes argentino", () => {
    expect(mesDe(new Date("2026-12-01T02:00:00Z"))).toBe(11); // 30/11 23:00 en Argentina
  });
});

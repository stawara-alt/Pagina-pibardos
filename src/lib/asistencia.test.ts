import { describe, expect, it } from "vitest";
import { horaDeReferencia, horaEnJuntada, mensajeLlegada, puedeMostrarQR, puedePinchar } from "./asistencia";
import { desdeInputs } from "./time";

describe("mensajeLlegada", () => {
  it("puntual, tarde y muy tarde", () => {
    expect(mensajeLlegada(0, 10).titulo).toBe("Puntual 👏");
    expect(mensajeLlegada(8, 10).titulo).toBe("Puntual 👏");
    expect(mensajeLlegada(23, 10).titulo).toBe("Llegaste 23 min tarde 😅");
    expect(mensajeLlegada(80, 10).titulo).toBe("Llegaste 1 h 20 min tarde 🙃");
  });
});

describe("horaEnJuntada (horas cargadas a mano)", () => {
  const citada = desdeInputs("2026-12-11", "21:30");
  it("antes de medianoche es el mismo día", () => {
    expect(horaEnJuntada("22:15", citada).toISOString()).toBe(desdeInputs("2026-12-11", "22:15").toISOString());
    expect(horaEnJuntada("19:00", citada).toISOString()).toBe(desdeInputs("2026-12-11", "19:00").toISOString());
  });
  it("después de medianoche es el día siguiente", () => {
    expect(horaEnJuntada("01:30", citada).toISOString()).toBe(desdeInputs("2026-12-12", "01:30").toISOString());
    expect(horaEnJuntada("05:00", citada).toISOString()).toBe(desdeInputs("2026-12-12", "05:00").toISOString());
  });
  it("juntada al mediodía", () => {
    const asado = desdeInputs("2026-12-13", "13:00");
    expect(horaEnJuntada("18:45", asado).toISOString()).toBe(desdeInputs("2026-12-13", "18:45").toISOString());
  });
});

describe("puedePinchar", () => {
  const e = { creado_por: "juan", anfitrion_id: "juan", qr_abierto_por: null };
  it("si nadie abrió el QR, el creador o el anfitrión", () => {
    expect(puedePinchar(e, { id: "juan", rol: "normal" })).toBe(true);
    expect(puedePinchar(e, { id: "tomi", rol: "normal" })).toBe(false);
  });
  it("si alguien abrió el QR, solo esa persona o un admin", () => {
    const abierto = { ...e, qr_abierto_por: "sofi" };
    expect(puedePinchar(abierto, { id: "sofi", rol: "normal" })).toBe(true);
    expect(puedePinchar(abierto, { id: "juan", rol: "normal" })).toBe(false);
    expect(puedePinchar(abierto, { id: "lu", rol: "admin" })).toBe(true);
  });
});

describe("quién muestra el QR", () => {
  const casa = { usa_qr: true, anfitrion_id: "jero", creado_por: "juan" };
  const admin = { id: "juan", rol: "admin" as const };
  it("en una juntada en casa, solo el anfitrión (ni el que la creó ni un admin)", () => {
    expect(puedeMostrarQR(casa, { id: "jero" })).toBe(true);
    expect(puedeMostrarQR(casa, admin)).toBe(false);
    expect(puedeMostrarQR(casa, { id: "tomi" })).toBe(false);
  });
  it("sin anfitrión (cena, salida), el que la organizó", () => {
    const cena = { usa_qr: true, anfitrion_id: null, creado_por: "sofi" };
    expect(puedeMostrarQR(cena, { id: "sofi" })).toBe(true);
    expect(puedeMostrarQR(cena, admin)).toBe(false);
  });
  it("salida sin previa: el organizador elegido, no el que la cargó", () => {
    const salida = { usa_qr: true, anfitrion_id: null, creado_por: "juan", organizador_id: "lu" };
    expect(puedeMostrarQR(salida, { id: "lu" })).toBe(true);
    expect(puedeMostrarQR(salida, { id: "juan" })).toBe(false);
  });
  it("salida con previa: el de la previa", () => {
    const salida = { usa_qr: true, anfitrion_id: "jero", creado_por: "juan", organizador_id: "lu" };
    expect(puedeMostrarQR(salida, { id: "jero" })).toBe(true);
    expect(puedeMostrarQR(salida, { id: "lu" })).toBe(false);
  });
  it("si la juntada no usa QR, nadie", () => {
    expect(puedeMostrarQR({ ...casa, usa_qr: false }, { id: "jero" })).toBe(false);
  });
});

describe("horaDeReferencia", () => {
  const previa = new Date("2026-12-12T02:00:00Z"); // 23:00 en Buenos Aires
  const boliche = new Date("2026-12-12T04:30:00Z"); // 01:30
  it("antes del boliche, la hora de la previa", () => {
    expect(horaDeReferencia({ hora_citada: previa, hora_boliche: boliche }, new Date("2026-12-12T03:00:00Z"))).toBe(previa);
  });
  it("desde la hora del boliche, la del boliche", () => {
    expect(horaDeReferencia({ hora_citada: previa, hora_boliche: boliche }, boliche)).toBe(boliche);
  });
  it("sin hora de boliche, siempre la citada", () => {
    expect(horaDeReferencia({ hora_citada: previa, hora_boliche: null }, new Date("2026-12-12T06:00:00Z"))).toBe(previa);
  });
});

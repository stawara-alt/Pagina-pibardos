import { describe, expect, it } from "vitest";
import { desdeInputs } from "../time";
import { enumerar, linkWhatsApp, mensajeInvitacion, mensajeRecordatorio, tituloEvento, type DatosAviso } from "./mensajes";

const juan = { nombre: "Juan Pérez", apodo: "Juan" };
const base: DatosAviso = {
  tipo: "casa",
  subtipo: null,
  titulo: null,
  lugar: null,
  hora_citada: desdeInputs("2026-12-11", "21:30"),
  fecha_fin: null,
  anfitrion: juan,
  cumpleaneros: [],
  link: "https://pibardos.vercel.app/e/abc",
};

describe("mensajeInvitacion", () => {
  it("arma el mensaje de una juntada en casa como en el ejemplo", () => {
    expect(mensajeInvitacion(base)).toBe(
      "🏠 Juntada en lo de Juan — viernes 11/12, llegada 21:30.\n¿Venís? Confirmá acá: https://pibardos.vercel.app/e/abc",
    );
  });

  it("agrega cumpleaños y lugar", () => {
    const m = mensajeInvitacion({
      ...base,
      lugar: "Av. Corrientes 1234",
      cumpleaneros: [juan, { nombre: "Pedro", apodo: null }],
    });
    expect(m).toContain("🎂 Festejamos el cumple de Juan y Pedro.");
    expect(m).toContain("📍 Av. Corrientes 1234");
  });

  it("en una cena el lugar va en el título y no se repite", () => {
    const m = mensajeInvitacion({ ...base, tipo: "cena", anfitrion: null, lugar: "La Farola" });
    expect(m.split("\n")[0]).toBe("🍽️ Cena en La Farola — viernes 11/12, a las 21:30.");
    expect(m).not.toContain("📍");
  });

  it("viaje de varios días", () => {
    const m = mensajeInvitacion({
      ...base,
      tipo: "especial",
      subtipo: "viaje",
      anfitrion: null,
      titulo: "Finde en Mar del Plata",
      hora_citada: desdeInputs("2027-01-15", "08:00"),
      fecha_fin: desdeInputs("2027-01-17", "20:00"),
    });
    expect(m.split("\n")[0]).toBe("✈️ Finde en Mar del Plata — del viernes 15/1 al domingo 17/1 (arranca 08:00).");
  });

  it("mensaje individual saluda por el apodo", () => {
    expect(mensajeInvitacion(base, { nombre: "Tomás", apodo: "Tomi" })).toMatch(/^Hola Tomi! 🏠/);
  });
});

describe("mensajeRecordatorio", () => {
  it("avisa que no respondió", () => {
    expect(mensajeRecordatorio(base, { nombre: "Tomás", apodo: "Tomi" })).toMatch(
      /^👋 Tomi, todavía no respondiste: 🏠 Juntada en lo de Juan/,
    );
  });
});

describe("utilidades", () => {
  it("tituloEvento usa el título cargado si hay", () => {
    expect(tituloEvento({ ...base, titulo: "Asado de fin de año" })).toBe("Asado de fin de año");
    expect(tituloEvento({ ...base, tipo: "especial", subtipo: "recital", anfitrion: null })).toBe("Recital");
  });

  it("salidas: previa en lo de alguien y boliche", () => {
    const salida = { ...base, tipo: "salida" as const, lugar: "Crobar", hora_citada: desdeInputs("2026-12-11", "23:00") };
    expect(mensajeInvitacion({ ...salida, hora_boliche: desdeInputs("2026-12-12", "01:30") }).split("\n")[0]).toBe(
      "🪩 Previa en lo de Juan y Crobar — viernes 11/12, previa 23:00 y boliche 01:30.",
    );
    expect(tituloEvento({ ...salida, anfitrion: null })).toBe("Salida a Crobar");
    expect(tituloEvento({ ...salida, anfitrion: null, lugar: null })).toBe("Salida");
  });

  it("enumerar", () => {
    expect(enumerar(["A"])).toBe("A");
    expect(enumerar(["A", "B", "C"])).toBe("A, B y C");
  });

  it("linkWhatsApp codifica el texto", () => {
    expect(linkWhatsApp("¿Venís? 🏠")).toBe("https://wa.me/?text=%C2%BFVen%C3%ADs%3F%20%F0%9F%8F%A0");
    expect(linkWhatsApp("hola", "5491123456789")).toBe("https://wa.me/5491123456789?text=hola");
  });
});

import { describe, expect, it } from "vitest";
import { armarCumple, cumpleLegible, esquemaDatosUsuario } from "./validacion";

describe("armarCumple (solo día y mes)", () => {
  it("guarda con año 2000 y sin importar el año real", () => {
    expect(armarCumple("3", "12")).toEqual({ ok: true, cumple: "2000-12-03" });
  });

  it("acepta el 29 de febrero", () => {
    expect(armarCumple("29", "2")).toEqual({ ok: true, cumple: "2000-02-29" });
  });

  it("vacío es válido (sin cumpleaños cargado)", () => {
    expect(armarCumple("", "")).toEqual({ ok: true, cumple: null });
    expect(armarCumple(null, null)).toEqual({ ok: true, cumple: null });
  });

  it("rechaza días que no existen o datos a medias", () => {
    expect(armarCumple("31", "4")).toEqual({ ok: false, error: "Abril no tiene día 31." });
    expect(armarCumple("30", "2").ok).toBe(false);
    expect(armarCumple("5", "").ok).toBe(false);
  });

  it("cumpleLegible", () => {
    expect(cumpleLegible("2000-12-03")).toBe("3 de diciembre");
    expect(cumpleLegible("1998-07-22")).toBe("22 de julio");
  });
});

describe("esquemaDatosUsuario", () => {
  it("arma el cumpleaños y normaliza el teléfono", () => {
    const r = esquemaDatosUsuario.safeParse({
      nombre: " Juan ",
      apodo: "",
      color: "#1F3FA6",
      emoji: "",
      telefono: "11 2345 6789",
      cumple_dia: "14",
      cumple_mes: "3",
    });
    expect(r.success && r.data).toEqual({
      nombre: "Juan",
      apodo: null,
      color: "#1F3FA6",
      emoji: null,
      telefono: "5491123456789",
      cumple: "2000-03-14",
    });
  });
});

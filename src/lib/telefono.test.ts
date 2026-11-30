import { describe, expect, it } from "vitest";
import { mostrarTelefono, normalizarTelefono } from "./telefono";

describe("normalizarTelefono", () => {
  it.each([
    ["5491123456789", "5491123456789"],
    ["+54 9 11 2345-6789", "5491123456789"],
    ["54 11 2345 6789", "5491123456789"],
    ["011 2345-6789", "5491123456789"],
    ["11 2345 6789", "5491123456789"],
    ["0054 9 351 555 1234", "5493515551234"],
    ["0351 555-1234", "5493515551234"],
  ])("%s → %s", (entrada, esperado) => {
    expect(normalizarTelefono(entrada)).toEqual({ ok: true, telefono: esperado });
  });

  it("vacío es válido (sin teléfono)", () => {
    expect(normalizarTelefono("")).toEqual({ ok: true, telefono: null });
    expect(normalizarTelefono(null)).toEqual({ ok: true, telefono: null });
  });

  it.each(["11 15 2345 6789", "1234", "5491123"])("rechaza %s", (entrada) => {
    expect(normalizarTelefono(entrada).ok).toBe(false);
  });
});

describe("mostrarTelefono", () => {
  it("formatea CABA y el interior", () => {
    expect(mostrarTelefono("5491123456789")).toBe("11 2345-6789");
    expect(mostrarTelefono("5493515551234")).toBe("351555-1234");
  });
});

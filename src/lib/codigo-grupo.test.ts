import { describe, expect, it } from "vitest";
import { normalizarCodigo, sugerirCodigo } from "./codigo-grupo";

describe("códigos de grupo", () => {
  it("normaliza mayúsculas, espacios y acentos", () => {
    expect(normalizarCodigo("ts")).toBe("TS");
    expect(normalizarCodigo(" t s ")).toBe("TS");
    expect(normalizarCodigo("Pibardós")).toBe("PIBARDOS");
  });
  it("rechaza muy cortos o muy largos", () => {
    expect(normalizarCodigo("T")).toBeNull();
    expect(normalizarCodigo("")).toBeNull();
    expect(normalizarCodigo("ABCDEFGHIJKLM")).toBeNull();
  });
  it("sugiere a partir del nombre", () => {
    expect(sugerirCodigo("Los Pibardos")).toBe("LP");
    expect(sugerirCodigo("Fútbol")).toBe("FUTBOL");
  });
});

import { describe, expect, it } from "vitest";
import { msHastaProximoToken, SEGUNDOS_QR, tokenQR, tokenQRValido, ventanaDe } from "./qr";

const secreto = "a".repeat(64);
const id = "11111111-2222-4333-8444-555555555555";
const t0 = Date.UTC(2026, 11, 12, 0, 30, 5); // 5 s después de empezar una ventana de 30 s

describe("token del QR", () => {
  it("vale el token vigente y el anterior, no el de antes", () => {
    const v = ventanaDe(t0);
    expect(tokenQRValido(secreto, id, tokenQR(secreto, id, v), t0)).toBe(true);
    expect(tokenQRValido(secreto, id, tokenQR(secreto, id, v - 1), t0)).toBe(true);
    expect(tokenQRValido(secreto, id, tokenQR(secreto, id, v - 2), t0)).toBe(false);
  });

  it("una foto del QR deja de servir al minuto", () => {
    const token = tokenQR(secreto, id, ventanaDe(t0));
    expect(tokenQRValido(secreto, id, token, t0 + 50_000)).toBe(true);
    expect(tokenQRValido(secreto, id, token, t0 + 65_000)).toBe(false);
  });

  it("el token depende del evento y del secreto", () => {
    const token = tokenQR(secreto, id, ventanaDe(t0));
    expect(tokenQRValido(secreto, "99999999-2222-4333-8444-555555555555", token, t0)).toBe(false);
    expect(tokenQRValido("b".repeat(64), id, token, t0)).toBe(false);
    expect(tokenQRValido(secreto, id, "basura", t0)).toBe(false);
  });

  it("cuánto le queda al token", () => {
    expect(msHastaProximoToken(t0)).toBe((SEGUNDOS_QR - 5) * 1000);
  });
});

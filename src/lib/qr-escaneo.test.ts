import { describe, expect, it } from "vitest";
import { rutaDeQR } from "./qr-escaneo";

describe("rutaDeQR (escáner de la app)", () => {
  const id = "0b8a0c4e-5d1f-4a3b-9c2d-7e6f5a4b3c2d";
  it("acepta el QR de llegada de cualquier dominio de la app", () => {
    expect(rutaDeQR(`https://pagina-pibardos.vercel.app/e/${id}/scan?t=Ab-_12345678wxyz`)).toBe(`/e/${id}/scan?t=Ab-_12345678wxyz`);
    expect(rutaDeQR(`http://localhost:3000/e/${id.toUpperCase()}/scan?t=abcdefgh`)).toBe(`/e/${id}/scan?t=abcdefgh`);
    expect(rutaDeQR(`/e/${id}/scan?t=abcdefgh`)).toBe(`/e/${id}/scan?t=abcdefgh`);
  });
  it("rechaza otros QR", () => {
    for (const t of [
      "",
      "hola",
      "https://wa.me/5491112345678",
      `https://x.com/e/${id}/scan`,
      `https://x.com/e/${id}/scan?t=a`,
      `https://x.com/e/${id}/llegada?t=abcdefgh`,
      `https://x.com/e/no-es-uuid/scan?t=abcdefgh`,
      `https://x.com/e/${id}/scan?t=<script>`,
    ]) {
      expect(rutaDeQR(t), t).toBeNull();
    }
  });
});

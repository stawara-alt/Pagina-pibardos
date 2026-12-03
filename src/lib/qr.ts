// Token del QR: cambia cada 30 segundos (HMAC con un secreto por evento),
// así una foto del QR mandada por WhatsApp no sirve para marcar la llegada desde otro lado.
// Se acepta el token vigente o el anterior, para no fallar justo en el cambio.

import { createHmac, timingSafeEqual } from "node:crypto";

export const SEGUNDOS_QR = 30;

export function ventanaDe(ms: number): number {
  return Math.floor(ms / 1000 / SEGUNDOS_QR);
}

export function tokenQR(secreto: string, eventoId: string, ventana: number): string {
  return createHmac("sha256", secreto).update(`${eventoId}:${ventana}`).digest("base64url").slice(0, 16);
}

export function tokenQRValido(secreto: string, eventoId: string, token: string, ahoraMs: number): boolean {
  if (!/^[A-Za-z0-9_-]{16}$/.test(token)) return false;
  const v = ventanaDe(ahoraMs);
  const recibido = Buffer.from(token);
  return [v, v - 1].some((w) => timingSafeEqual(Buffer.from(tokenQR(secreto, eventoId, w)), recibido));
}

/** Milisegundos que le quedan al token actual. */
export function msHastaProximoToken(ahoraMs: number): number {
  return (ventanaDe(ahoraMs) + 1) * SEGUNDOS_QR * 1000 - ahoraMs;
}


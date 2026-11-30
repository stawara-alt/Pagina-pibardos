// Firma y verificación del token de sesión (sin acceso a la base).
// Lo usan tanto el servidor como el proxy.

import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const COOKIE_SESION = "pib_sesion";
export const DURACION_SESION_DIAS = 365;

export type DatosSesion = { uid: string; sv: number };

/**
 * Clave para firmar las sesiones. Si no se configuró SESSION_SECRET, se deriva de
 * DATABASE_URL (que ya es secreta). Cambiar cualquiera de las dos cierra todas las sesiones.
 */
function clave(): Uint8Array {
  const secreto = process.env.SESSION_SECRET?.trim();
  if (secreto) {
    if (secreto.length < 32) throw new Error("SESSION_SECRET tiene que tener al menos 32 caracteres.");
    return new TextEncoder().encode(secreto);
  }
  const db = process.env.DATABASE_URL;
  if (!db) throw new Error("Falta DATABASE_URL. Revisá el README, paso 4.");
  return createHash("sha256").update(`pibardos-sesion|${db}`).digest();
}

export async function firmarSesion(datos: DatosSesion): Promise<string> {
  return new SignJWT({ sv: datos.sv })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(datos.uid)
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_DIAS}d`)
    .sign(clave());
}

export async function verificarSesion(token: string | undefined): Promise<DatosSesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.sv !== "number") return null;
    return { uid: payload.sub, sv: payload.sv };
  } catch {
    return null;
  }
}

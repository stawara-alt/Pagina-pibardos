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

// ---------------------------------------------------------------------
// Perfiles que ya entraron en este celular (para pasar de un grupo a otro sin PIN)

export const COOKIE_PERFILES = "pib_perfiles";

export async function firmarPerfiles(lista: DatosSesion[]): Promise<string> {
  return new SignJWT({ p: lista.map((x) => [x.uid, x.sv]) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_DIAS}d`)
    .sign(clave());
}

export async function verificarPerfiles(token: string | undefined): Promise<DatosSesion[]> {
  if (!token) return [];
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    if (!Array.isArray(payload.p)) return [];
    return payload.p
      .filter((x): x is [string, number] => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "number")
      .map(([uid, sv]) => ({ uid, sv }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------
// Escaneo pendiente: cuando alguien escanea el QR, el servidor valida el token
// en ese momento y guarda en una cookie firmada que el escaneo fue válido y a
// qué hora. Así, si tiene que loguearse primero, el QR no se le vence mientras
// pone el PIN, y la llegada queda con la hora del escaneo.

export const COOKIE_ESCANEO = "pib_escaneo";
export const MINUTOS_ESCANEO = 10;

export type DatosEscaneo = { eventoId: string; at: number };

export async function firmarEscaneo(d: DatosEscaneo): Promise<string> {
  return new SignJWT({ e: d.eventoId, at: d.at })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MINUTOS_ESCANEO}m`)
    .sign(clave());
}

export async function verificarEscaneo(token: string | undefined): Promise<DatosEscaneo | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    if (typeof payload.e !== "string" || typeof payload.at !== "number") return null;
    return { eventoId: payload.e, at: payload.at };
  } catch {
    return null;
  }
}

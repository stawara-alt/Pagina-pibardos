import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { asegurarEsquema, sql } from "./db";
import {
  COOKIE_PERFILES,
  COOKIE_SESION,
  DURACION_SESION_DIAS,
  firmarPerfiles,
  firmarSesion,
  verificarPerfiles,
  verificarSesion,
  type DatosSesion,
} from "./session-token";
import type { Usuario } from "./tipos";

/** Usuario logueado (o null). Se resuelve una sola vez por request. */
export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  const datos = await verificarSesion(token);
  if (!datos) return null;
  await asegurarEsquema();
  const filas = await sql<Usuario[]>`
    select id, grupo_id, nombre, apodo, color, telefono, cumple, rol, activo, cuenta_id,
      case when foto is not null then foto_version end as foto_version
    from users
    where id = ${datos.uid} and activo and session_version = ${datos.sv}
  `;
  return filas[0] ?? null;
});

async function rutaActual(): Promise<string> {
  return (await headers()).get("x-ruta") ?? "/";
}

export async function requerirUsuario(): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect(`/login?next=${encodeURIComponent(await rutaActual())}`);
  return u;
}

export async function requerirAdmin(): Promise<Usuario> {
  const u = await requerirUsuario();
  if (u.rol !== "admin") redirect("/");
  return u;
}

const OPCIONES_COOKIE = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACION_SESION_DIAS * 24 * 60 * 60,
});

/** Entra con ese perfil (y lo recuerda en este celular, para pasar de grupo sin PIN). */
export async function guardarCookieSesion(uid: string, sessionVersion: number) {
  const token = await firmarSesion({ uid, sv: sessionVersion });
  (await cookies()).set(COOKIE_SESION, token, OPCIONES_COOKIE());
  await recordarPerfil(uid, sessionVersion);
}

export async function borrarCookieSesion() {
  (await cookies()).delete(COOKIE_SESION);
}

// ---------------------------------------------------------------------
// Perfiles recordados en este celular: los que ya entraron acá con su PIN
// (o se crearon desde acá). Pasar a uno de ellos no pide PIN. Si un admin le
// cierra las sesiones a ese perfil, su versión cambia y vuelve a pedirlo.

const MAX_PERFILES = 12;

export async function perfilesRecordados(): Promise<DatosSesion[]> {
  return verificarPerfiles((await cookies()).get(COOKIE_PERFILES)?.value);
}

export async function recordarPerfil(uid: string, sv: number) {
  const lista = (await perfilesRecordados()).filter((p) => p.uid !== uid);
  lista.unshift({ uid, sv });
  (await cookies()).set(COOKIE_PERFILES, await firmarPerfiles(lista.slice(0, MAX_PERFILES)), OPCIONES_COOKIE());
}

export async function olvidarPerfiles() {
  (await cookies()).delete(COOKIE_PERFILES);
}

// ---------------------------------------------------------------------
// Grupo elegido en este celular (para mostrar la lista de nombres al entrar)

export const COOKIE_GRUPO = "pib_grupo";

export async function guardarCookieGrupo(codigo: string) {
  (await cookies()).set(COOKIE_GRUPO, codigo, OPCIONES_COOKIE());
}

export async function leerCookieGrupo(): Promise<string | null> {
  return (await cookies()).get(COOKIE_GRUPO)?.value ?? null;
}

export async function borrarCookieGrupo() {
  (await cookies()).delete(COOKIE_GRUPO);
}

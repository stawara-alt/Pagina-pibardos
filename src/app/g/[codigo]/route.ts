import { NextResponse, connection, type NextRequest } from "next/server";
import { COOKIE_GRUPO } from "@/lib/auth";
import { normalizarCodigo } from "@/lib/codigo-grupo";
import { grupoPorCodigo } from "@/lib/datos/grupos";
import { sql } from "@/lib/db";
import { COOKIE_SESION, verificarSesion } from "@/lib/session-token";

// Link para pasar al grupo: /g/TS → queda elegido el grupo y va a la lista de nombres.
export async function GET(req: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  await connection();
  const codigo = normalizarCodigo(decodeURIComponent((await params).codigo));
  const grupo = codigo ? await grupoPorCodigo(codigo) : null;
  if (!grupo) return NextResponse.redirect(new URL("/login?error=codigo", req.url));

  // Si ya estaba adentro de ese mismo grupo, directo al inicio
  const sesion = await verificarSesion(req.cookies.get(COOKIE_SESION)?.value);
  let mismoGrupo = false;
  if (sesion) {
    const filas = await sql<{ grupo_id: string }[]>`select grupo_id from users where id = ${sesion.uid}`;
    mismoGrupo = filas[0]?.grupo_id === grupo.id;
  }
  // Con sesión en otro grupo: a la página para entrar (si ya está ahí) o sumarse, sin cerrar la sesión
  if (sesion && !mismoGrupo) {
    return NextResponse.redirect(new URL(`/grupos/unirme?codigo=${grupo.codigo}`, req.url));
  }
  const respuesta = NextResponse.redirect(new URL(mismoGrupo ? "/" : "/login", req.url));
  respuesta.cookies.set(COOKIE_GRUPO, grupo.codigo, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });
  return respuesta;
}

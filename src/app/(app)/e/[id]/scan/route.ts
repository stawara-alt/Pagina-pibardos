import { NextResponse, connection, type NextRequest } from "next/server";
import { secretoDelQR } from "@/lib/datos/asistencia";
import { esUuid } from "@/lib/datos/eventos";
import { tokenQRValido } from "@/lib/qr";
import { COOKIE_ESCANEO, COOKIE_SESION, MINUTOS_ESCANEO, firmarEscaneo, verificarSesion } from "@/lib/session-token";

// La URL del QR: /e/{id}/scan?t={token}
// Valida el token en el momento del escaneo, guarda el escaneo en una cookie firmada
// y manda a la pantalla que registra la llegada (pasando por el login si hace falta).
// No escribe en la base: el registro se hace con una acción (POST) en /e/{id}/llegada.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const destino = new URL(`/e/${id}/llegada`, req.url);
  if (!esUuid(id)) return NextResponse.redirect(new URL("/", req.url));

  const token = req.nextUrl.searchParams.get("t") ?? "";
  const evento = await secretoDelQR(id);
  if (!evento) return NextResponse.redirect(new URL("/", req.url));
  if (!evento.usa_qr || !tokenQRValido(evento.qr_secret, id, token, Date.now())) {
    destino.searchParams.set("error", "vencido");
    return NextResponse.redirect(destino);
  }

  const sesion = await verificarSesion(req.cookies.get(COOKIE_SESION)?.value);
  const respuesta = sesion
    ? NextResponse.redirect(destino)
    : NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(`/e/${id}/llegada`)}`, req.url));
  respuesta.cookies.set(COOKIE_ESCANEO, await firmarEscaneo({ eventoId: id, at: Date.now() }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MINUTOS_ESCANEO * 60,
  });
  respuesta.headers.set("Cache-Control", "no-store");
  return respuesta;
}

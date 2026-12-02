import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION, verificarSesion } from "@/lib/session-token";

// Chequeo rápido antes de cada página: si no hay sesión válida, al login.
// (La verificación completa, contra la base, se hace igual en cada página y acción.)

const PUBLICAS = ["/login", "/setup", "/crear", "/g"];
// La URL del QR resuelve sola el login (guarda el escaneo antes de mandar a loguearse)
const ESCANEO = /^\/e\/[0-9a-f-]{36}\/scan$/i;

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const ruta = pathname + search;

  const headers = new Headers(req.headers);
  headers.set("x-ruta", ruta);

  const esPublica = PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/")) || ESCANEO.test(pathname);
  if (!esPublica) {
    const sesion = await verificarSesion(req.cookies.get(COOKIE_SESION)?.value);
    if (!sesion) {
      const url = new URL("/login", req.url);
      if (ruta !== "/") url.searchParams.set("next", ruta);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|iconos/|manifest.webmanifest|sw.js|offline.html|robots.txt|api/).*)",
  ],
};

import { connection } from "next/server";
import { puedeMostrarQR } from "@/lib/asistencia";
import { usuarioActual } from "@/lib/auth";
import { asistenciaEnVivo, secretoDelQR } from "@/lib/datos/asistencia";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { msHastaProximoToken, tokenQR, ventanaDe } from "@/lib/qr";
import { urlBase } from "@/lib/url";

// Lo consulta el Modo QR cada pocos segundos: devuelve la URL vigente del QR
// (con el token que rota cada 30 s) y quién llegó hasta ahora.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const sinCache = { "Cache-Control": "no-store" };
  const yo = await usuarioActual();
  if (!yo) return Response.json({ error: "Tenés que entrar a la app." }, { status: 401, headers: sinCache });
  const { id } = await params;
  const evento = esUuid(id) ? await obtenerEvento(id, yo.grupo_id) : null;
  if (!evento || !puedeMostrarQR(evento, yo)) {
    return Response.json({ error: "No podés mostrar este QR." }, { status: 403, headers: sinCache });
  }
  const [secreto, asistencia, base] = await Promise.all([secretoDelQR(id), asistenciaEnVivo(id), urlBase()]);
  const ahora = Date.now();
  const token = tokenQR(secreto!.qr_secret, id, ventanaDe(ahora));
  return Response.json(
    {
      url: `${base}/e/${id}/scan?t=${token}`,
      msRestantes: msHastaProximoToken(ahora),
      estado: evento.estado,
      // El anfitrión no "llega": no se cuenta acá
      llegaron: asistencia
        .filter((a) => a.llegada && a.origen_llegada !== "anfitrion")
        .map((a) => ({ id: a.user_id, llegada: a.llegada, salida: a.salida })),
    },
    { headers: sinCache },
  );
}

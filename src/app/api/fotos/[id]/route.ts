import { connection } from "next/server";
import { esUuid } from "@/lib/datos/eventos";
import { leerFoto } from "@/lib/datos/usuarios";

// Devuelve la foto de perfil. La URL lleva ?v=<versión>, así que se puede
// guardar en caché para siempre: cuando alguien cambia la foto, cambia la URL.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!esUuid(id)) return new Response("No encontrada", { status: 404 });

  const foto = await leerFoto(id);
  if (!foto) return new Response("No encontrada", { status: 404, headers: { "Cache-Control": "no-store" } });

  const pedida = new URL(request.url).searchParams.get("v");
  const cache =
    pedida === String(foto.version) ? "public, max-age=31536000, immutable" : "public, max-age=60";

  return new Response(new Uint8Array(foto.bytes), {
    headers: {
      "Content-Type": foto.tipo,
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

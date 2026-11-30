import { connection } from "next/server";
import { sql } from "@/lib/db";

// Vercel lo llama una vez por día (ver vercel.json). Hace una consulta mínima
// para que Supabase no pause la base por inactividad en el plan gratuito.
export async function GET(request: Request) {
  await connection();
  const secreto = process.env.CRON_SECRET;
  if (secreto && request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return new Response("No autorizado", { status: 401 });
  }
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from events`;
  return Response.json({ ok: true, eventos: n, at: new Date().toISOString() });
}

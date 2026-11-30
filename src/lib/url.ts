import "server-only";
import { headers } from "next/headers";

/** URL pública de la app, para armar links (WhatsApp, QR). */
export async function urlBase(): Promise<string> {
  const configurada = process.env.APP_URL?.trim();
  if (configurada) return configurada.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

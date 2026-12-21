// Ayudas para mostrar eventos (puras, sin acceso a la base).

import type { Evento, Usuario } from "./tipos";
import { emojiEvento, tituloEvento } from "./whatsapp/mensajes";

export function mapaUsuarios(usuarios: Usuario[]): Map<string, Usuario> {
  return new Map(usuarios.map((u) => [u.id, u]));
}

export function titulo(
  e: Pick<Evento, "tipo" | "subtipo" | "titulo" | "lugar" | "anfitrion_id">,
  usuarios: Map<string, Usuario>,
) {
  const anfitrion = e.anfitrion_id ? (usuarios.get(e.anfitrion_id) ?? null) : null;
  return tituloEvento({ ...e, anfitrion });
}

export function emoji(e: Pick<Evento, "tipo" | "subtipo">) {
  return emojiEvento(e.tipo, e.subtipo);
}

export const ETIQUETA_TIPO = {
  casa: "Juntada en casa",
  cena: "Cena afuera",
  especial: "Evento especial",
  salida: "Salida",
} as const;

/** Texto del estado para mostrar, o null si está programado y todavía no empezó. */
export function etiquetaEstado(
  e: Pick<Evento, "estado" | "hora_citada" | "fecha_fin" | "usa_qr"> & { tipo?: Evento["tipo"] },
  ahora: Date,
): string | null {
  if (e.estado === "cancelado") return "Cancelado";
  if (e.estado === "pinchado") return e.usa_qr && e.tipo !== "salida" ? "Pinchó" : "Terminó";
  if (e.estado === "en_curso") return "En curso";
  if (ahora.getTime() >= e.hora_citada.getTime()) {
    const fin = e.fecha_fin ?? new Date(e.hora_citada.getTime() + 12 * 3600_000);
    return ahora.getTime() < fin.getTime() ? "En curso" : "Sin cerrar";
  }
  return null;
}

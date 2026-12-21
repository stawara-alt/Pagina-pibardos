// Reglas de permisos. Son funciones puras: se usan en el servidor (antes de
// cualquier cambio) y también en la interfaz para mostrar u ocultar botones.

import type { Evento, Usuario } from "./tipos";

type Quien = Pick<Usuario, "id" | "rol">;

/** Editar, cancelar y avisar por WhatsApp: creador, anfitrión, organizador (salidas) o admin. */
export function puedeGestionarEvento(
  evento: Pick<Evento, "creado_por" | "anfitrion_id"> & {
    organizador_id?: string | null;
  },
  u: Quien,
): boolean {
  return u.rol === "admin" || evento.creado_por === u.id || evento.anfitrion_id === u.id || evento.organizador_id === u.id;
}

/** Se puede responder si estás invitado, el evento no se canceló ni terminó y todavía no llegó la hora citada. */
export function puedeResponder(evento: Pick<Evento, "estado" | "hora_citada">, invitado: boolean, ahora: Date): boolean {
  if (!invitado) return false;
  if (evento.estado === "cancelado" || evento.estado === "pinchado") return false;
  return ahora.getTime() < evento.hora_citada.getTime();
}

/** Motivo legible por el que no se puede responder (o null si se puede). */
export function motivoNoResponder(evento: Pick<Evento, "estado" | "hora_citada">, invitado: boolean, ahora: Date): string | null {
  if (!invitado) return "No estás en la lista de invitados.";
  if (evento.estado === "cancelado") return "Se canceló.";
  if (evento.estado === "pinchado") return "Ya terminó.";
  if (ahora.getTime() >= evento.hora_citada.getTime()) return "Ya pasó la hora citada: la respuesta quedó cerrada.";
  return null;
}

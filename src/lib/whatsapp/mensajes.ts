// Textos de los avisos por WhatsApp. Funciones puras (testeadas).

import { diaCorto, hora } from "../time";
import { nombreCorto, type TipoEvento } from "../tipos";

type Persona = { nombre: string; apodo: string | null };

export type DatosAviso = {
  tipo: TipoEvento;
  subtipo: string | null;
  titulo: string | null;
  lugar: string | null;
  hora_citada: Date;
  fecha_fin: Date | null;
  anfitrion: Persona | null;
  cumpleaneros: Persona[];
  link: string;
  /** Salidas con previa: a qué hora van al boliche */
  hora_boliche?: Date | null;
};

const EMOJI_SUBTIPO: [RegExp, string][] = [
  [/viaje|escapada|finde/i, "✈️"],
  [/recital|show|concierto|festival/i, "🎸"],
  [/partido|cancha|f[uú]tbol|fulbo/i, "⚽"],
  [/salida|bar|boliche|birra/i, "🍻"],
  [/asado/i, "🥩"],
];

export function emojiEvento(tipo: TipoEvento, subtipo: string | null): string {
  if (tipo === "casa") return "🏠";
  if (tipo === "cena") return "🍽️";
  if (tipo === "salida") return "🪩";
  for (const [re, emoji] of EMOJI_SUBTIPO) if (subtipo && re.test(subtipo)) return emoji;
  return "🎉";
}

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Juan", "Juan y Pedro", "Juan, Pedro y Tomi" */
export function enumerar(nombres: string[]): string {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** Título para mostrar: el que cargaron o uno armado según el tipo. */
export function tituloEvento(e: Pick<DatosAviso, "tipo" | "subtipo" | "titulo" | "lugar" | "anfitrion">): string {
  if (e.titulo?.trim()) return e.titulo.trim();
  if (e.tipo === "casa") return e.anfitrion ? `Juntada en lo de ${nombreCorto(e.anfitrion)}` : "Juntada";
  if (e.tipo === "cena") return e.lugar?.trim() ? `Cena en ${e.lugar.trim()}` : "Cena afuera";
  if (e.tipo === "salida") {
    const boliche = e.lugar?.trim();
    if (e.anfitrion) return `Previa en lo de ${nombreCorto(e.anfitrion)}${boliche ? ` y ${boliche}` : ""}`;
    return boliche ? `Salida a ${boliche}` : "Salida";
  }
  return e.subtipo?.trim() ? capitalizar(e.subtipo.trim()) : "Evento especial";
}

/** "viernes 12/12, llegada 21:30" o "del viernes 12/12 al domingo 14/12 (arranca 08:00)" */
export function cuandoEvento(
  e: Pick<DatosAviso, "tipo" | "hora_citada" | "fecha_fin"> & {
    anfitrion?: Persona | null;
    hora_boliche?: Date | null;
  },
): string {
  const dia = diaCorto(e.hora_citada);
  const h = hora(e.hora_citada);
  if (e.fecha_fin && diaCorto(e.fecha_fin) !== dia) {
    return `del ${dia} al ${diaCorto(e.fecha_fin)} (arranca ${h})`;
  }
  if (e.tipo === "salida" && e.anfitrion) {
    return `${dia}, previa ${h}${e.hora_boliche ? ` y boliche ${hora(e.hora_boliche)}` : ""}`;
  }
  return e.tipo === "casa" ? `${dia}, llegada ${h}` : `${dia}, a las ${h}`;
}

function cuerpo(e: DatosAviso): string[] {
  const lineas = [`${emojiEvento(e.tipo, e.subtipo)} ${tituloEvento(e)} — ${cuandoEvento(e)}.`];
  if (e.cumpleaneros.length) {
    lineas.push(`🎂 Festejamos el cumple de ${enumerar(e.cumpleaneros.map(nombreCorto))}.`);
  }
  const lugar = e.lugar?.trim();
  if (lugar && !tituloEvento(e).includes(lugar)) lineas.push(`📍 ${lugar}`);
  return lineas;
}

/** Mensaje para mandar al grupo (o a cada uno). */
export function mensajeInvitacion(e: DatosAviso, destinatario?: Persona): string {
  const lineas = cuerpo(e);
  if (destinatario) lineas[0] = `Hola ${nombreCorto(destinatario)}! ${lineas[0]}`;
  lineas.push(`¿Venís? Confirmá acá: ${e.link}`);
  return lineas.join("\n");
}

/** Recordatorio para el que todavía no respondió. */
export function mensajeRecordatorio(e: DatosAviso, destinatario: Persona): string {
  const lineas = cuerpo(e);
  lineas[0] = `👋 ${nombreCorto(destinatario)}, todavía no respondiste: ${lineas[0]}`;
  lineas.push(`Confirmá acá: ${e.link}`);
  return lineas.join("\n");
}

/** Link de wa.me. Sin teléfono abre WhatsApp para elegir el chat (ej: el grupo). */
export function linkWhatsApp(texto: string, telefono?: string | null): string {
  const destino = telefono ? telefono : "";
  return `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
}

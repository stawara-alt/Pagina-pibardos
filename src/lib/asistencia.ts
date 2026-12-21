// Reglas de llegadas, salidas y pinche (puras, con tests).

import { puedeGestionarEvento } from "./permisos";
import { desdeInputs, duracion, inputFecha, sumarDias } from "./time";
import type { Evento, Usuario } from "./tipos";

type Quien = Pick<Usuario, "id" | "rol">;

/** Mensaje después de escanear: "Puntual 👏", "Llegaste 23 min tarde 😅"… */
export function mensajeLlegada(tardanzaMin: number, toleranciaMin: number): { titulo: string; detalle: string } {
  if (tardanzaMin <= 0)
    return {
      titulo: "Puntual 👏",
      detalle: "Llegaste antes de la hora citada.",
    };
  if (tardanzaMin <= toleranciaMin)
    return {
      titulo: "Puntual 👏",
      detalle: `Llegaste ${tardanzaMin} min después, dentro de la tolerancia.`,
    };
  if (tardanzaMin < 60)
    return {
      titulo: `Llegaste ${tardanzaMin} min tarde 😅`,
      detalle: "La próxima, un poco antes.",
    };
  return {
    titulo: `Llegaste ${duracion(tardanzaMin)} tarde 🙃`,
    detalle: "Por lo menos viniste.",
  };
}

/**
 * Convierte una hora "HH:MM" cargada a mano en el instante correcto de la juntada:
 * la primera vez que esa hora ocurre desde 3 horas antes de la hora citada.
 * Así, para una juntada citada a las 21:30, "01:30" es la madrugada siguiente.
 */
export function horaEnJuntada(hhmm: string, horaCitada: Date): Date {
  const candidata = desdeInputs(inputFecha(horaCitada), hhmm);
  const desde = horaCitada.getTime() - 3 * 3600_000;
  return candidata.getTime() < desde ? sumarDias(candidata, 1) : candidata;
}

/**
 * Mostrar el QR: solo el anfitrión (ni admins ni el que la creó: el que tiene el QR
 * podría marcarse la llegada sin estar). Si no hay anfitrión (cenas, salidas,
 * especiales), el que la organizó.
 */
export function puedeMostrarQR(
  e: Pick<Evento, "creado_por" | "anfitrion_id" | "usa_qr"> & {
    organizador_id?: string | null;
  },
  u: Pick<Quien, "id">,
): boolean {
  if (!e.usa_qr) return false;
  return e.anfitrion_id ? e.anfitrion_id === u.id : (e.organizador_id ?? e.creado_por) === u.id;
}

/**
 * Contra qué hora se mide la llegada. En una salida con previa, el que llega
 * después de la hora del boliche fue directo al boliche: se mide contra esa hora.
 */
export function horaDeReferencia(e: { hora_citada: Date; hora_boliche?: Date | null }, llegada: Date): Date {
  return e.hora_boliche && llegada.getTime() >= e.hora_boliche.getTime() ? e.hora_boliche : e.hora_citada;
}

/**
 * Pinchar: el que abrió el QR o un admin. Si nadie abrió el QR todavía,
 * cualquiera de los que gestionan el evento (creador, anfitrión).
 */
export function puedePinchar(e: Pick<Evento, "creado_por" | "anfitrion_id" | "qr_abierto_por">, u: Quien): boolean {
  if (u.rol === "admin") return true;
  if (e.qr_abierto_por) return e.qr_abierto_por === u.id;
  return puedeGestionarEvento(e, u);
}

/** Corregir llegadas y salidas a mano: creador, anfitrión o admin. */
export function puedeCorregir(e: Pick<Evento, "creado_por" | "anfitrion_id">, u: Quien): boolean {
  return puedeGestionarEvento(e, u);
}

/** Se puede escanear o marcar salidas mientras no se cerró ni canceló. */
export function estaAbierto(e: Pick<Evento, "estado">): boolean {
  return e.estado === "programado" || e.estado === "en_curso";
}

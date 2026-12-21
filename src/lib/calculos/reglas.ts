// Reglas de cálculo: qué pasó con cada persona en cada evento.
// Funciones puras (sin base de datos). Todo se calcula con instantes, así que
// las juntadas que cruzan la medianoche no necesitan ningún caso especial.

import { horaDeReferencia, partesDe } from "../salida";
import { bajadasDeUltimoMomento } from "../rsvp";
import type { CambioRsvp, Respuesta, TipoEvento } from "../tipos";

export type EventoCalculo = {
  id: string;
  tipo: TipoEvento;
  subtipo?: string | null;
  /** Personas cuyo cumpleaños se festeja en este evento. */
  cumpleaneros?: string[];
  hora_citada: Date;
  hora_pinche: Date | null;
  usa_qr: boolean;
  anfitrion_id: string | null;
  creado_por: string;
  /** Juntada de antes de la app (o cargada para atrás): las respuestas no cuentan. */
  sin_respuestas?: boolean;
  /** Salidas: quién organiza (si no, el que la creó) y a qué hora van al boliche. */
  organizador_id?: string | null;
  hora_boliche?: Date | null;
  invitaciones: { user_id: string; rsvp: Respuesta | null }[];
  asistencias: {
    user_id: string;
    llegada: Date | null;
    salida: Date | null;
    salida_automatica: boolean;
    /** Salidas: a qué partes fue y cuándo llegó al boliche. */
    previa?: boolean | null;
    boliche?: boolean | null;
    llegada_boliche?: Date | null;
  }[];
  historial: CambioRsvp[];
};

export type ConfigReglas = {
  tolerancia_min: number;
  umbral_salida_min: number;
  horas_ultimo_momento: number;
};

/** Eventos que valen más: festejos de cumpleaños y viajes o escapadas. */
export type Categoria = "cumple" | "viaje" | null;

const VIAJE = /viaje|escapada|finde|vacaciones/i;

export function categoriaEvento(e: Pick<EventoCalculo, "tipo" | "subtipo" | "cumpleaneros">): Categoria {
  if ((e.cumpleaneros ?? []).length > 0) return "cumple";
  if (e.tipo === "especial" && e.subtipo && VIAJE.test(e.subtipo)) return "viaje";
  return null;
}

export type Participacion = {
  userId: string;
  eventoId: string;
  categoria: Categoria;
  fue: boolean;
  rsvp: Respuesta | null;
  esAnfitrion: boolean;
  /** Creó una cena o evento especial y fue. */
  organizo: boolean;
  /** Dijo "Voy" (y lo mantuvo) pero no fue. */
  planton: boolean;
  /** Dijo "Voy" y fue (el anfitrión no cuenta). */
  cumplio: boolean;
  /** Dijo "No voy" pero apareció. */
  sorpresa: boolean;
  /** Nunca respondió (el anfitrión no cuenta). */
  sinResponder: boolean;
  /** Pasó de "Voy" a "No voy" poco antes y no fue. */
  bajadaUltimoMomento: boolean;
  /** Hora de llegada registrada (solo invitados, en eventos con QR). */
  llegada: Date | null;
  /** Minutos tarde (0 si llegó antes o justo). null si no hay datos o es el anfitrión. */
  tardanzaMin: number | null;
  /** true si la tardanza supera la tolerancia. */
  llegoTarde: boolean | null;
  /** Minutos que se fue antes del pinche (0 si se quedó hasta el final). */
  minutosAntesDelPinche: number | null;
  seFueAntes: boolean | null;
  apagoLaLuz: boolean | null;
  /** Minutos que estuvo en la juntada. */
  minutosEnJuntada: number | null;
  /** Salidas: si fue a la previa y al boliche (null en las demás juntadas). */
  fuePrevia: boolean | null;
  fueBoliche: boolean | null;
};

const minutos = (desde: Date, hasta: Date) => Math.round((hasta.getTime() - desde.getTime()) / 60_000);

/** Una fila por cada persona invitada o que fue (y el anfitrión). */
export function participaciones(e: EventoCalculo, config: ConfigReglas): Participacion[] {
  // Sin respuestas (juntada de antes de la app): no hay plantones, ni "cumplió", ni "no respondió"
  const cuentanRespuestas = !e.sin_respuestas;
  const bajadas = cuentanRespuestas
    ? bajadasDeUltimoMomento(e.historial, e.hora_citada, config.horas_ultimo_momento)
    : new Set<string>();
  const rsvpDe = new Map(e.invitaciones.map((i) => [i.user_id, i.rsvp]));
  const asistenciaDe = new Map(e.asistencias.map((a) => [a.user_id, a]));
  const personas = new Set<string>([
    ...e.invitaciones.map((i) => i.user_id),
    ...e.asistencias.map((a) => a.user_id),
    ...(e.anfitrion_id ? [e.anfitrion_id] : []),
  ]);
  // Hay horarios confiables solo si el evento usó QR
  const conHorarios = e.usa_qr;
  const categoria = categoriaEvento(e);

  const esSalida = e.tipo === "salida";

  return [...personas].map((userId) => {
    const esAnfitrion = e.anfitrion_id === userId;
    const a = asistenciaDe.get(userId);
    const fue = esAnfitrion || !!a;
    const rsvp = rsvpDe.get(userId) ?? null;
    // Salidas: a qué partes fue. El de la previa siempre estuvo en la previa.
    const partes = esSalida && fue ? partesDe(e, a ?? { llegada: null }) : null;
    const fuePrevia = esSalida ? !!partes && (partes.previa || esAnfitrion) : null;
    const fueBoliche = esSalida ? !!partes && (a ? partes.boliche : false) : null;

    let llegada: Date | null = null;
    let tardanzaMin: number | null = null;
    let llegoTarde: boolean | null = null;
    let minutosAntesDelPinche: number | null = null;
    let seFueAntes: boolean | null = null;
    let apagoLaLuz: boolean | null = null;
    let minutosEnJuntada: number | null = null;

    // En una salida, el de la previa también se va al boliche: su salida cuenta como la de todos
    const anfitrionQueSale = esAnfitrion && e.tipo === "salida";

    if (fue && conHorarios) {
      if (esAnfitrion && !anfitrionQueSale) {
        // Está en su casa: no llega tarde ni se va antes. Su tiempo es de la hora citada al pinche.
        if (e.hora_pinche) minutosEnJuntada = minutos(e.hora_citada, e.hora_pinche);
      } else if (a) {
        // El de la previa está en su casa: no llega (ni tarde ni puntual). El que va directo al boliche, contra esa hora.
        if (a.llegada && !anfitrionQueSale) {
          llegada = a.llegada;
          const referencia = esSalida ? horaDeReferencia(e, !!fuePrevia) : e.hora_citada;
          tardanzaMin = Math.max(0, minutos(referencia, a.llegada));
          llegoTarde = tardanzaMin > config.tolerancia_min;
        }
        // En una salida, quedarse hasta el final (o irse antes) cuenta solo para los que fueron al boliche
        if (e.hora_pinche && (a.salida || a.salida_automatica) && fueBoliche !== false) {
          minutosAntesDelPinche = a.salida_automatica || !a.salida ? 0 : Math.max(0, minutos(a.salida, e.hora_pinche));
          seFueAntes = minutosAntesDelPinche > config.umbral_salida_min;
          apagoLaLuz = !seFueAntes;
        }
        const salida = a.salida ?? (a.salida_automatica ? e.hora_pinche : null);
        if (a.llegada && salida) minutosEnJuntada = Math.max(0, minutos(a.llegada, salida));
      }
    }

    return {
      userId,
      eventoId: e.id,
      categoria,
      fue,
      rsvp,
      esAnfitrion,
      organizo: fue && e.tipo !== "casa" && (e.organizador_id ?? e.creado_por) === userId,
      planton: cuentanRespuestas && !fue && rsvp === "voy",
      cumplio: cuentanRespuestas && fue && !esAnfitrion && rsvp === "voy",
      sorpresa: cuentanRespuestas && fue && !esAnfitrion && rsvp === "no_voy",
      sinResponder: cuentanRespuestas && !esAnfitrion && rsvp === null,
      bajadaUltimoMomento: !fue && bajadas.has(userId),
      llegada,
      tardanzaMin,
      llegoTarde,
      minutosAntesDelPinche,
      seFueAntes,
      apagoLaLuz,
      minutosEnJuntada,
      fuePrevia,
      fueBoliche,
    };
  });
}

// Salidas: una parte en la previa (en lo de alguien) y otra en el boliche, cada una con sus horarios.
// Funciones puras: las usan la página, la línea de tiempo y el cálculo de puntos.

export type FaseSalida = "previa" | "en_camino" | "boliche";

type EventoSalida = {
  anfitrion_id: string | null;
  fin_previa?: Date | null;
  inicio_boliche?: Date | null;
};

/** Hay previa si alguien pone casa. Si no, es solo boliche. */
export const tienePrevia = (e: Pick<EventoSalida, "anfitrion_id">) => !!e.anfitrion_id;

/** En qué parte está la salida ahora: en la previa, yendo al boliche o en el boliche. */
export function faseSalida(e: EventoSalida): FaseSalida {
  if (!tienePrevia(e) || e.inicio_boliche) return "boliche";
  return e.fin_previa ? "en_camino" : "previa";
}

export type FilaPartes = {
  llegada: Date | null;
  llegada_boliche?: Date | null;
  previa?: boolean | null;
  boliche?: boolean | null;
};

/**
 * A qué partes fue cada uno. Las filas que no lo tienen marcado (las primeras salidas)
 * se deducen de los horarios: el que llegó a la misma hora que al boliche fue directo.
 */
export function partesDe(e: Pick<EventoSalida, "anfitrion_id">, a: FilaPartes): { previa: boolean; boliche: boolean } {
  if (!tienePrevia(e)) return { previa: false, boliche: true };
  const directo = !!(a.llegada_boliche && a.llegada && a.llegada.getTime() >= a.llegada_boliche.getTime());
  return { previa: a.previa ?? !directo, boliche: a.boliche ?? true };
}

/** Contra qué hora se mide la llegada: la de la previa, o la del boliche si fue directo. */
export function horaDeReferencia(e: { hora_citada: Date; hora_boliche?: Date | null }, fueALaPrevia: boolean): Date {
  return fueALaPrevia ? e.hora_citada : (e.hora_boliche ?? e.hora_citada);
}

export type Tramo = { desde: Date; hasta: Date | null };

type EventoTramos = EventoSalida & { hora_citada: Date; hora_pinche: Date | null };
type FilaTramos = FilaPartes & { salida: Date | null; salida_automatica?: boolean };

const minimo = (...fechas: (Date | null | undefined)[]) =>
  fechas.filter((d): d is Date => !!d).reduce<Date | null>((m, d) => (!m || d < m ? d : m), null);

/** El rato de cada uno en la previa y en el boliche (para la línea de tiempo). */
export function tramosDe(e: EventoTramos, a: FilaTramos, esAnfitrion: boolean): { previa: Tramo | null; boliche: Tramo | null } {
  const partes = partesDe(e, a);
  const salida = a.salida ?? (a.salida_automatica ? e.hora_pinche : null);
  const llegoAlBoliche = a.llegada_boliche ?? (partes.boliche ? (e.inicio_boliche ?? null) : null);

  let previa: Tramo | null = null;
  if (partes.previa) {
    const desde = esAnfitrion ? e.hora_citada : a.llegada;
    // Si siguió al boliche, la previa termina cuando se fueron (o cuando llegó al boliche)
    const hasta = partes.boliche ? minimo(e.fin_previa, llegoAlBoliche, salida) : salida;
    if (desde) previa = { desde, hasta };
  }

  let boliche: Tramo | null = null;
  if (partes.boliche) {
    const desde = partes.previa ? llegoAlBoliche : (a.llegada_boliche ?? a.llegada);
    if (desde) boliche = { desde, hasta: salida };
  }
  return { previa, boliche };
}

/** Los horarios de cada parte de la salida, para mostrarlos. */
export function horariosSalida(
  e: EventoTramos & { hora_boliche?: Date | null },
  asistencias: FilaTramos[],
): { previa: Tramo | null; boliche: Tramo | null } {
  const conPrevia = tienePrevia(e);
  const llegadasAlBoliche = asistencias
    .map((a) => (partesDe(e, a).previa ? a.llegada_boliche : (a.llegada_boliche ?? a.llegada)))
    .filter((d): d is Date => !!d);
  const inicioBoliche = e.inicio_boliche ?? minimo(...llegadasAlBoliche) ?? (conPrevia ? null : e.hora_citada);
  return {
    previa: conPrevia ? { desde: e.hora_citada, hasta: e.fin_previa ?? inicioBoliche ?? e.hora_pinche } : null,
    boliche: inicioBoliche ? { desde: inicioBoliche, hasta: e.hora_pinche } : null,
  };
}

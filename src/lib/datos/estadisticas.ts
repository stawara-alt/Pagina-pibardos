import "server-only";
import { sql } from "../db";
import type { EventoCalculo } from "../calculos/reglas";
import type { CambioRsvp, Evento, Respuesta, TipoEvento } from "../tipos";

export type EventoEstadistica = EventoCalculo & Pick<Evento, "titulo" | "subtipo" | "lugar">;

/**
 * Eventos cerrados (pinchados) del rango, con todo lo necesario para calcular.
 * Los cancelados y los que todavía no se cerraron no cuentan.
 */
export async function eventosParaCalculo(
  grupoId: string,
  desde: Date,
  hasta: Date,
  tipo?: TipoEvento | null,
): Promise<EventoEstadistica[]> {
  const eventos = await sql<Omit<EventoEstadistica, "invitaciones" | "asistencias" | "historial">[]>`
    select id, tipo, subtipo, titulo, lugar, hora_citada, hora_pinche, usa_qr, anfitrion_id, creado_por,
      (es_retroactivo or sin_respuestas) as sin_respuestas, organizador_id, hora_boliche,
      coalesce((select array_agg(b.user_id) from event_birthdays b where b.event_id = events.id), '{}') as cumpleaneros
    from events
    where grupo_id = ${grupoId} and estado = 'pinchado' and hora_citada >= ${desde} and hora_citada < ${hasta}
      ${tipo ? sql`and tipo = ${tipo}` : sql``}
    order by hora_citada
  `;
  if (eventos.length === 0) return [];
  const ids = eventos.map((e) => e.id);

  const [invitaciones, asistencias, historial] = await Promise.all([
    sql<{ event_id: string; user_id: string; rsvp: Respuesta | null }[]>`
      select event_id, user_id, rsvp from invitations where event_id = any(${ids}::uuid[])
    `,
    sql<
      {
        event_id: string;
        user_id: string;
        llegada: Date | null;
        salida: Date | null;
        salida_automatica: boolean;
        previa: boolean | null;
        boliche: boolean | null;
        llegada_boliche: Date | null;
      }[]
    >`
      select event_id, user_id, llegada, salida, salida_automatica, previa, boliche, llegada_boliche
      from attendance where event_id = any(${ids}::uuid[])
    `,
    sql<(CambioRsvp & { event_id: string })[]>`
      select event_id, user_id, de, a, at from rsvp_history where event_id = any(${ids}::uuid[])
    `,
  ]);

  const agrupar = <T extends { event_id: string }>(filas: T[]) => {
    const m = new Map<string, T[]>();
    for (const f of filas) m.set(f.event_id, [...(m.get(f.event_id) ?? []), f]);
    return m;
  };
  const inv = agrupar(invitaciones);
  const asi = agrupar(asistencias);
  const his = agrupar(historial);

  return eventos.map((e) => ({
    ...e,
    invitaciones: inv.get(e.id) ?? [],
    asistencias: asi.get(e.id) ?? [],
    historial: his.get(e.id) ?? [],
  }));
}

export type Festejo = Pick<Evento, "id" | "hora_citada" | "tipo" | "subtipo" | "titulo" | "lugar" | "anfitrion_id" | "estado"> & {
  user_id: string;
};

/** Cumpleaños festejados en eventos del rango (los cancelados no cuentan). */
export async function festejosDeCumple(grupoId: string, desde: Date, hasta: Date): Promise<Festejo[]> {
  return sql<Festejo[]>`
    select b.user_id, e.id, e.hora_citada, e.tipo, e.subtipo, e.titulo, e.lugar, e.anfitrion_id, e.estado
    from event_birthdays b
    join events e on e.id = b.event_id
    where e.grupo_id = ${grupoId} and e.estado <> 'cancelado' and e.hora_citada >= ${desde} and e.hora_citada < ${hasta}
    order by e.hora_citada
  `;
}

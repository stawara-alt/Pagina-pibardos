import "server-only";
import { sql } from "../db";
import type { EventoCalculo } from "../calculos/reglas";
import type { CambioRsvp, Evento, Respuesta, TipoEvento } from "../tipos";

export type EventoEstadistica = EventoCalculo & Pick<Evento, "titulo" | "subtipo" | "lugar">;

/**
 * Eventos cerrados (pinchados) del rango, con todo lo necesario para calcular.
 * Los cancelados y los que todavía no se cerraron no cuentan.
 */
export async function eventosParaCalculo(desde: Date, hasta: Date, tipo?: TipoEvento | null): Promise<EventoEstadistica[]> {
  const eventos = await sql<Omit<EventoEstadistica, "invitaciones" | "asistencias" | "historial">[]>`
    select id, tipo, subtipo, titulo, lugar, hora_citada, hora_pinche, usa_qr, anfitrion_id, creado_por
    from events
    where estado = 'pinchado' and hora_citada >= ${desde} and hora_citada < ${hasta}
      ${tipo ? sql`and tipo = ${tipo}` : sql``}
    order by hora_citada
  `;
  if (eventos.length === 0) return [];
  const ids = eventos.map((e) => e.id);

  const [invitaciones, asistencias, historial] = await Promise.all([
    sql<{ event_id: string; user_id: string; rsvp: Respuesta | null }[]>`
      select event_id, user_id, rsvp from invitations where event_id = any(${ids}::uuid[])
    `,
    sql<{ event_id: string; user_id: string; llegada: Date | null; salida: Date | null; salida_automatica: boolean }[]>`
      select event_id, user_id, llegada, salida, salida_automatica from attendance where event_id = any(${ids}::uuid[])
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

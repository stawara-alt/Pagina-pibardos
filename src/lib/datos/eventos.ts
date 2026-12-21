import "server-only";
import { randomBytes } from "node:crypto";
import type { Fragment, ISql } from "postgres";
import { sql } from "../db";
import { motivoNoResponder } from "../permisos";
import type { CambioRsvp, Evento, Invitacion, Respuesta, TipoEvento } from "../tipos";

const columnas = () => sql`
  e.id, e.tipo, e.subtipo, e.titulo, e.lugar, e.hora_citada, e.fecha_fin, e.anfitrion_id,
  e.creado_por, e.usa_qr, e.qr_abierto_por, e.hora_pinche, e.estado, e.es_retroactivo, e.sin_respuestas, e.cancelada_ya_terminada, e.fin_previa, e.inicio_boliche,
  e.organizador_id, e.hora_boliche, e.notas
`;

// Un evento sigue "vigente" hasta 12 h después de la hora citada (o hasta su fecha de fin).
const vigente = () => sql`
  e.estado in ('programado', 'en_curso')
  and coalesce(e.fecha_fin, e.hora_citada + interval '12 hours') > now()
`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function esUuid(x: string): boolean {
  return UUID.test(x);
}

// ---------------------------------------------------------------------
// Lectura

export type Asistencia = {
  user_id: string;
  llegada: Date | null;
  salida: Date | null;
  salida_automatica: boolean;
  origen_llegada: string | null;
  origen_salida: string | null;
  editado_manual: boolean;
  /** Salidas: a qué partes fue y cuándo llegó al boliche. */
  previa: boolean | null;
  boliche: boolean | null;
  llegada_boliche: Date | null;
};

export type EventoDetalle = Evento & {
  invitaciones: Invitacion[];
  cumpleaneros: string[];
  historial: CambioRsvp[];
  asistencias: Asistencia[];
};

/** Un evento del grupo (null si no existe o es de otro grupo). */
export async function obtenerEvento(id: string, grupoId: string): Promise<EventoDetalle | null> {
  if (!esUuid(id)) return null;
  const [eventos, invitaciones, cumples, historial, asistencias] = await Promise.all([
    sql<Evento[]>`select ${columnas()} from events e where e.id = ${id} and e.grupo_id = ${grupoId}`,
    sql<Invitacion[]>`select user_id, rsvp, respondido_at from invitations where event_id = ${id}`,
    sql<{ user_id: string }[]>`select user_id from event_birthdays where event_id = ${id}`,
    sql<CambioRsvp[]>`select user_id, de, a, at from rsvp_history where event_id = ${id} order by at`,
    sql<Asistencia[]>`
      select user_id, llegada, salida, salida_automatica, origen_llegada::text, origen_salida::text, editado_manual,
        previa, boliche, llegada_boliche
      from attendance where event_id = ${id}
    `,
  ]);
  const e = eventos[0];
  if (!e) return null;
  return { ...e, invitaciones, cumpleaneros: cumples.map((c) => c.user_id), historial, asistencias };
}

export type EventoResumen = Evento & {
  van: number;
  tal_vez: number;
  no_van: number;
  sin_responder: number;
  invitados: number;
  mi_respuesta: Respuesta | null;
  estoy_invitado: boolean;
  cumpleaneros: string[];
  fueron: number;
  fui: boolean;
};

function consultaResumen(grupoId: string, userId: string, filtro: Fragment, orden: "asc" | "desc", limite?: number) {
  return sql<EventoResumen[]>`
    select ${columnas()},
      count(i.user_id) filter (where i.rsvp = 'voy')::int     as van,
      count(i.user_id) filter (where i.rsvp = 'tal_vez')::int as tal_vez,
      count(i.user_id) filter (where i.rsvp = 'no_voy')::int  as no_van,
      count(i.user_id) filter (where i.user_id is not null and i.rsvp is null)::int as sin_responder,
      count(i.user_id)::int as invitados,
      max(case when i.user_id = ${userId} then i.rsvp::text end) as mi_respuesta,
      coalesce(bool_or(i.user_id = ${userId}), false) as estoy_invitado,
      coalesce((select array_agg(b.user_id) from event_birthdays b where b.event_id = e.id), '{}') as cumpleaneros,
      (select count(*) from attendance a where a.event_id = e.id)::int as fueron,
      exists(select 1 from attendance a where a.event_id = e.id and a.user_id = ${userId}) as fui
    from events e
    left join invitations i on i.event_id = e.id
    where e.grupo_id = ${grupoId} and ${filtro}
    group by e.id
    order by e.hora_citada ${orden === "asc" ? sql`asc` : sql`desc`}
    ${limite ? sql`limit ${limite}` : sql``}
  `;
}

/** Eventos que todavía no terminaron (próximos o en curso), del más cercano al más lejano. */
export function listarVigentes(grupoId: string, userId: string, limite?: number) {
  return consultaResumen(grupoId, userId, vigente(), "asc", limite);
}

/** Eventos que ya terminaron o se cancelaron, del año indicado, del más reciente al más viejo. */
export function listarPasados(grupoId: string, userId: string, desde: Date, hasta: Date) {
  return consultaResumen(
    grupoId,
    userId,
    sql`not (${vigente()}) and e.hora_citada >= ${desde} and e.hora_citada < ${hasta}`,
    "desc",
  );
}

/** Próximo evento vigente al que estoy invitado (o null). */
export async function proximoEventoPara(grupoId: string, userId: string): Promise<EventoResumen | null> {
  const filas = await consultaResumen(
    grupoId,
    userId,
    sql`${vigente()} and exists (select 1 from invitations x where x.event_id = e.id and x.user_id = ${userId})`,
    "asc",
    1,
  );
  return filas[0] ?? null;
}

/** Años que tienen eventos (para el filtro de la lista). */
export async function aniosConEventos(grupoId: string): Promise<number[]> {
  const filas = await sql<{ anio: number }[]>`
    select distinct extract(year from hora_citada at time zone 'America/Argentina/Buenos_Aires')::int as anio
    from events where grupo_id = ${grupoId} order by anio desc
  `;
  return filas.map((f) => f.anio);
}

// ---------------------------------------------------------------------
// Escritura

export type DatosEvento = {
  tipo: TipoEvento;
  subtipo: string | null;
  titulo: string | null;
  lugar: string | null;
  hora_citada: Date;
  fecha_fin: Date | null;
  anfitrion_id: string | null;
  usa_qr: boolean;
  notas: string | null;
  invitados: string[];
  cumpleaneros: string[];
  /** Salidas */
  organizador_id?: string | null;
  hora_boliche?: Date | null;
};

export async function registrarAuditoria(
  tx: ISql,
  a: {
    actor_id: string;
    accion: string;
    event_id?: string | null;
    user_id?: string | null;
    campo?: string | null;
    antes?: string | null;
    despues?: string | null;
  },
) {
  await tx`
    insert into audit_log (actor_id, accion, event_id, user_id, campo, antes, despues)
    values (${a.actor_id}, ${a.accion}, ${a.event_id ?? null}, ${a.user_id ?? null},
            ${a.campo ?? null}, ${a.antes ?? null}, ${a.despues ?? null})
  `;
}

export async function crearEvento(
  grupoId: string,
  datos: DatosEvento,
  creadoPor: string,
  opciones: { retroactivo?: boolean } = {},
): Promise<string> {
  const secreto = randomBytes(32).toString("hex");
  const retro = opciones.retroactivo ?? false;
  return sql.begin(async (tx) => {
    const [{ id }] = await tx<{ id: string }[]>`
      insert into events (grupo_id, tipo, subtipo, titulo, lugar, hora_citada, fecha_fin, anfitrion_id,
                          creado_por, usa_qr, qr_secret, notas, es_retroactivo, organizador_id, hora_boliche)
      values (${grupoId}, ${datos.tipo}, ${datos.subtipo}, ${datos.titulo}, ${datos.lugar}, ${datos.hora_citada},
              ${datos.fecha_fin}, ${datos.anfitrion_id}, ${creadoPor}, ${retro ? false : datos.usa_qr}, ${secreto},
              ${datos.notas}, ${retro}, ${datos.organizador_id ?? null}, ${datos.hora_boliche ?? null})
      returning id
    `;
    if (datos.invitados.length) {
      await tx`
        insert into invitations (event_id, user_id)
        select ${id}, unnest(${datos.invitados}::uuid[])
      `;
    }
    if (datos.cumpleaneros.length) {
      await tx`
        insert into event_birthdays (event_id, user_id)
        select ${id}, unnest(${datos.cumpleaneros}::uuid[])
      `;
    }
    // El que la arma va: queda con "Voy" sin tener que confirmar (si no puede, lo cambia).
    if (!retro && datos.invitados.includes(creadoPor)) {
      await tx`
        update invitations set rsvp = 'voy', respondido_at = now()
        where event_id = ${id} and user_id = ${creadoPor}
      `;
      await tx`insert into rsvp_history (event_id, user_id, de, a) values (${id}, ${creadoPor}, null, 'voy')`;
    }
    await registrarAuditoria(tx, { actor_id: creadoPor, accion: "crear_evento", event_id: id });
    return id;
  });
}

export async function actualizarEvento(id: string, datos: DatosEvento, actor: string): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      update events set
        tipo = ${datos.tipo}, subtipo = ${datos.subtipo}, titulo = ${datos.titulo}, lugar = ${datos.lugar},
        hora_citada = ${datos.hora_citada}, fecha_fin = ${datos.fecha_fin}, anfitrion_id = ${datos.anfitrion_id},
        usa_qr = ${datos.usa_qr}, notas = ${datos.notas}, organizador_id = ${datos.organizador_id ?? null},
        hora_boliche = ${datos.hora_boliche ?? null}, actualizado_at = now()
      where id = ${id}
    `;
    // Invitados: se agregan los nuevos (sin respuesta) y se sacan los que ya no están.
    await tx`
      delete from invitations
      where event_id = ${id} and not (user_id = any(${datos.invitados}::uuid[]))
    `;
    if (datos.invitados.length) {
      await tx`
        insert into invitations (event_id, user_id)
        select ${id}, unnest(${datos.invitados}::uuid[])
        on conflict do nothing
      `;
    }
    await tx`delete from event_birthdays where event_id = ${id}`;
    if (datos.cumpleaneros.length) {
      await tx`
        insert into event_birthdays (event_id, user_id)
        select ${id}, unnest(${datos.cumpleaneros}::uuid[])
      `;
    }
    await registrarAuditoria(tx, { actor_id: actor, accion: "editar_evento", event_id: id });
  });
}

export async function cancelarEvento(id: string, actor: string): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      update events set estado = 'cancelado', cancelada_ya_terminada = (estado = 'pinchado'), actualizado_at = now()
      where id = ${id} and estado <> 'cancelado'
    `;
    await registrarAuditoria(tx, { actor_id: actor, accion: "cancelar_evento", event_id: id });
  });
}

export async function reactivarEvento(id: string, actor: string): Promise<void> {
  await sql.begin(async (tx) => {
    // Si ya había terminado cuando la cancelaron, vuelve a contar como terminada (con sus llegadas y salidas)
    await tx`
      update events
      set estado = case when cancelada_ya_terminada then 'pinchado'::estado_evento else 'programado'::estado_evento end,
          cancelada_ya_terminada = false, actualizado_at = now()
      where id = ${id} and estado = 'cancelado'
    `;
    await registrarAuditoria(tx, { actor_id: actor, accion: "reactivar_evento", event_id: id });
  });
}

export type ResultadoRespuesta = { ok: true; cambio: boolean } | { ok: false; error: string };

/**
 * Guarda la respuesta (Voy / No voy / Tal vez) y deja registro del cambio.
 * Las reglas se vuelven a chequear acá adentro, con la fila bloqueada.
 */
export async function responder(eventoId: string, userId: string, respuesta: Respuesta): Promise<ResultadoRespuesta> {
  return sql.begin(async (tx) => {
    const eventos = await tx<{ estado: Evento["estado"]; hora_citada: Date }[]>`
      select estado, hora_citada from events where id = ${eventoId} for share
    `;
    const evento = eventos[0];
    if (!evento) return { ok: false, error: "Ese evento no existe." } as const;

    const invs = await tx<{ rsvp: Respuesta | null }[]>`
      select rsvp from invitations where event_id = ${eventoId} and user_id = ${userId} for update
    `;
    const motivo = motivoNoResponder(evento, invs.length > 0, new Date());
    if (motivo) return { ok: false, error: motivo } as const;

    const anterior = invs[0].rsvp;
    if (anterior === respuesta) return { ok: true, cambio: false } as const;

    await tx`
      update invitations set rsvp = ${respuesta}, respondido_at = now()
      where event_id = ${eventoId} and user_id = ${userId}
    `;
    await tx`
      insert into rsvp_history (event_id, user_id, de, a)
      values (${eventoId}, ${userId}, ${anterior}, ${respuesta})
    `;
    return { ok: true, cambio: true } as const;
  });
}

/** Borra del todo una juntada cancelada (respuestas, asistencias, cumples). Los gastos quedan, sin juntada. */
export async function borrarEventoCancelado(id: string, grupoId: string, actor: string, descripcion: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    const borrados =
      await tx`delete from events where id = ${id} and grupo_id = ${grupoId} and estado = 'cancelado' returning id`;
    if (borrados.length === 0) return false;
    await registrarAuditoria(tx, { actor_id: actor, accion: "borrar_evento", campo: "evento", antes: descripcion });
    return true;
  });
}

/** Marca (o desmarca) que las respuestas de una juntada pasada no cuentan para los puntos. */
export async function marcarSinRespuestas(id: string, grupoId: string, valor: boolean, actor: string): Promise<void> {
  await sql.begin(async (tx) => {
    const r = await tx`
      update events set sin_respuestas = ${valor}
      where id = ${id} and grupo_id = ${grupoId} and sin_respuestas <> ${valor}
      returning id
    `;
    if (r.length) {
      await registrarAuditoria(tx, {
        actor_id: actor,
        accion: "editar_evento",
        event_id: id,
        campo: "sin_respuestas",
        antes: String(!valor),
        despues: String(valor),
      });
    }
  });
}

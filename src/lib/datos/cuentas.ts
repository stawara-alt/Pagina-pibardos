import "server-only";
import type { Fragment, ISql } from "postgres";
import { asegurarEsquema, sql } from "../db";
import { calcularSaldos, simplificarDeudas, type Parte } from "../cuentas";
import type { Evento } from "../tipos";

// Los montos son bigint (centavos) en la base: se leen como float8 para que
// lleguen como número (son enteros exactos hasta 2^53).

export type EventoDeGasto = Pick<Evento, "id" | "tipo" | "subtipo" | "titulo" | "lugar" | "anfitrion_id">;

export type Gasto = {
  id: string;
  event_id: string | null;
  evento: EventoDeGasto | null;
  descripcion: string;
  monto: number;
  pagado_por: string;
  fecha: string; // "AAAA-MM-DD"
  creado_por: string;
  creado_at: Date;
  partes: Parte[];
};

export type Pago = {
  id: string;
  de: string;
  a: string;
  monto: number;
  creado_por: string;
  at: Date;
};

export type DatosGasto = {
  descripcion: string;
  monto: number;
  pagado_por: string;
  fecha: string;
  event_id: string | null;
  partes: Parte[];
};

const consultaGastos = (grupoId: string, filtro: Fragment) => sql<Gasto[]>`
  select g.id, g.event_id, g.descripcion, g.monto::float8 as monto, g.pagado_por, g.fecha,
    g.creado_por, g.creado_at,
    case when e.id is null then null else json_build_object(
      'id', e.id, 'tipo', e.tipo, 'subtipo', e.subtipo, 'titulo', e.titulo,
      'lugar', e.lugar, 'anfitrion_id', e.anfitrion_id) end as evento,
    coalesce((
      select json_agg(json_build_object('user_id', p.user_id, 'monto', p.monto) order by p.monto desc, p.user_id)
      from gasto_partes p where p.gasto_id = g.id
    ), '[]'::json) as partes
  from gastos g
  left join events e on e.id = g.event_id
  where g.grupo_id = ${grupoId} and ${filtro}
  order by g.fecha desc, g.creado_at desc
`;

/** Todos los gastos del grupo, del más nuevo al más viejo. */
export async function listarGastos(grupoId: string): Promise<Gasto[]> {
  await asegurarEsquema();
  return consultaGastos(grupoId, sql`true`);
}

export async function gastosDeEvento(grupoId: string, eventoId: string): Promise<Gasto[]> {
  await asegurarEsquema();
  return consultaGastos(grupoId, sql`g.event_id = ${eventoId}`);
}

export async function gastoPorId(id: string, grupoId: string): Promise<Gasto | null> {
  await asegurarEsquema();
  const filas = await consultaGastos(grupoId, sql`g.id = ${id}`);
  return filas[0] ?? null;
}

export async function listarPagos(grupoId: string): Promise<Pago[]> {
  await asegurarEsquema();
  return sql<Pago[]>`
    select id, de, a, monto::float8 as monto, creado_por, at
    from pagos where grupo_id = ${grupoId}
    order by at desc
  `;
}

export async function pagoPorId(id: string, grupoId: string): Promise<Pago | null> {
  const filas = await sql<Pago[]>`
    select id, de, a, monto::float8 as monto, creado_por, at
    from pagos where id = ${id} and grupo_id = ${grupoId}
  `;
  return filas[0] ?? null;
}

async function guardarPartes(tx: ISql, gastoId: string, partes: Parte[]) {
  await tx`delete from gasto_partes where gasto_id = ${gastoId}`;
  if (partes.length) {
    await tx`
      insert into gasto_partes (gasto_id, user_id, monto)
      select ${gastoId}, unnest(${partes.map((p) => p.user_id)}::uuid[]), unnest(${partes.map((p) => p.monto)}::bigint[])
    `;
  }
}

export async function crearGasto(grupoId: string, d: DatosGasto, creadoPor: string): Promise<string> {
  await asegurarEsquema();
  return sql.begin(async (tx) => {
    const [{ id }] = await tx<{ id: string }[]>`
      insert into gastos (grupo_id, event_id, descripcion, monto, pagado_por, fecha, creado_por)
      values (${grupoId}, ${d.event_id}, ${d.descripcion}, ${d.monto}, ${d.pagado_por}, ${d.fecha}, ${creadoPor})
      returning id
    `;
    await guardarPartes(tx, id, d.partes);
    return id;
  });
}

export async function actualizarGasto(id: string, d: DatosGasto): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      update gastos set
        event_id = ${d.event_id}, descripcion = ${d.descripcion}, monto = ${d.monto},
        pagado_por = ${d.pagado_por}, fecha = ${d.fecha}, actualizado_at = now()
      where id = ${id}
    `;
    await guardarPartes(tx, id, d.partes);
  });
}

export async function borrarGasto(id: string, grupoId: string): Promise<void> {
  await sql`delete from gastos where id = ${id} and grupo_id = ${grupoId}`;
}

export async function crearPago(grupoId: string, p: { de: string; a: string; monto: number }, creadoPor: string): Promise<void> {
  await asegurarEsquema();
  await sql`
    insert into pagos (grupo_id, de, a, monto, creado_por)
    values (${grupoId}, ${p.de}, ${p.a}, ${p.monto}, ${creadoPor})
  `;
}

export async function borrarPago(id: string, grupoId: string): Promise<void> {
  await sql`delete from pagos where id = ${id} and grupo_id = ${grupoId}`;
}

/** Alias (o CBU) de cada persona del grupo, para mostrar a quién transferir. */
export async function aliasDelGrupo(grupoId: string): Promise<Map<string, string>> {
  await asegurarEsquema();
  const filas = await sql<{ id: string; alias_pago: string }[]>`
    select id, alias_pago from users where grupo_id = ${grupoId} and alias_pago is not null
  `;
  return new Map(filas.map((f) => [f.id, f.alias_pago]));
}

export async function guardarAlias(userId: string, alias: string | null): Promise<void> {
  await asegurarEsquema();
  await sql`update users set alias_pago = ${alias} where id = ${userId}`;
}

export type EventoParaGasto = EventoDeGasto & {
  hora_citada: Date;
  /** Los que fueron (si ya se marcó) o, si no, los que dijeron que van. */
  participantes: string[];
};

/** Juntadas recientes o próximas, para elegir de cuál es un gasto. */
export async function eventosParaGasto(grupoId: string, incluir?: string | null): Promise<EventoParaGasto[]> {
  await asegurarEsquema();
  const filas = await sql<(EventoDeGasto & { hora_citada: Date; fueron: string[]; van: string[] })[]>`
    select e.id, e.tipo, e.subtipo, e.titulo, e.lugar, e.anfitrion_id, e.hora_citada,
      coalesce((select array_agg(a.user_id::text) from attendance a where a.event_id = e.id), '{}') as fueron,
      coalesce((select array_agg(i.user_id::text) from invitations i where i.event_id = e.id and i.rsvp = 'voy'), '{}') as van
    from events e
    where e.grupo_id = ${grupoId}
      and (
        (e.estado <> 'cancelado'
          and e.hora_citada > now() - interval '120 days'
          and e.hora_citada < now() + interval '60 days')
        or e.id = ${incluir ?? null}::uuid
      )
    order by e.id = ${incluir ?? null}::uuid desc nulls last, e.hora_citada desc
    limit 40
  `;
  return filas
    .map(({ fueron, van, ...e }) => ({ ...e, participantes: fueron.length ? fueron : van }))
    .sort((a, b) => b.hora_citada.getTime() - a.hora_citada.getTime());
}

/** Gastos, pagos, saldo de cada uno y quién le paga a quién para quedar a mano. */
export async function resumenCuentas(grupoId: string) {
  const [gastos, pagos] = await Promise.all([listarGastos(grupoId), listarPagos(grupoId)]);
  const saldos = calcularSaldos(gastos, pagos);
  return { gastos, pagos, saldos, deudas: simplificarDeudas(saldos) };
}

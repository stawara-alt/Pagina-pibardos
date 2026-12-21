import "server-only";
import type { ISql } from "postgres";
import { sql } from "../db";
import { faseSalida, horaDeReferencia } from "../salida";
import { registrarAuditoria } from "./eventos";
import type { EstadoEvento, TipoEvento } from "../tipos";

type EventoBloqueado = {
  tipo: TipoEvento;
  hora_citada: Date;
  hora_boliche: Date | null;
  fin_previa: Date | null;
  inicio_boliche: Date | null;
  estado: EstadoEvento;
  anfitrion_id: string | null;
  usa_qr: boolean;
};

async function eventoParaActualizar(tx: ISql, eventoId: string): Promise<EventoBloqueado | null> {
  const filas = await tx<EventoBloqueado[]>`
    select tipo, hora_citada, hora_boliche, fin_previa, inicio_boliche, estado, anfitrion_id, usa_qr
    from events where id = ${eventoId} for update
  `;
  return filas[0] ?? null;
}

const abierto = (e: EventoBloqueado) => e.estado === "programado" || e.estado === "en_curso";

/** El anfitrión "llega" a la hora citada: se crea su fila si no existe. En una salida, está en la previa. */
async function asegurarAnfitrion(tx: ISql, eventoId: string, e: EventoBloqueado) {
  if (!e.anfitrion_id) return;
  const salida = e.tipo === "salida";
  await tx`
    insert into attendance (event_id, user_id, llegada, origen_llegada, previa, boliche)
    values (${eventoId}, ${e.anfitrion_id}, ${e.hora_citada}, 'anfitrion', ${salida ? true : null}, ${salida ? false : null})
    on conflict (event_id, user_id) do nothing
  `;
}

export async function secretoDelQR(eventoId: string) {
  const filas = await sql<{ qr_secret: string; estado: EstadoEvento; usa_qr: boolean }[]>`
    select qr_secret, estado, usa_qr from events where id = ${eventoId}
  `;
  return filas[0] ?? null;
}

/** Al abrir el Modo QR: queda registrado quién lo abrió y la juntada pasa a "en curso". */
export async function abrirQR(eventoId: string, userId: string): Promise<void> {
  await sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e || !abierto(e) || !e.usa_qr) return;
    await tx`
      update events set
        qr_abierto_por = coalesce(qr_abierto_por, ${userId}),
        qr_abierto_at = coalesce(qr_abierto_at, now()),
        estado = 'en_curso'
      where id = ${eventoId}
    `;
    await asegurarAnfitrion(tx, eventoId, e);
  });
}

export type ResultadoLlegada =
  | { tipo: "llegada"; tardanzaMin: number; parte?: "previa" | "boliche" }
  /** Salidas: el que ya estaba (en la previa) y ahora llegó al boliche */
  | { tipo: "boliche" }
  | { tipo: "ya"; llegada: Date }
  | { tipo: "anfitrion" }
  | { tipo: "cerrado"; estado: EstadoEvento }
  | { tipo: "no_existe" };

/** Marca la llegada (si todavía no tenía). Ignora repetidos. */
export async function registrarLlegada(
  eventoId: string,
  userId: string,
  at: Date,
  origen: "qr" | "boton",
): Promise<ResultadoLlegada> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e) return { tipo: "no_existe" } as const;
    if (!abierto(e)) return { tipo: "cerrado", estado: e.estado } as const;
    const salida = e.tipo === "salida";
    // En una salida, después de "Nos vamos al boliche" las llegadas son al boliche
    const alBoliche = salida && faseSalida(e) !== "previa";

    if (e.anfitrion_id === userId && !alBoliche) {
      await asegurarAnfitrion(tx, eventoId, e);
      await tx`update events set estado = 'en_curso' where id = ${eventoId} and estado = 'programado'`;
      return { tipo: "anfitrion" } as const;
    }

    if (e.anfitrion_id === userId) await asegurarAnfitrion(tx, eventoId, e);
    const previas = await tx<{ llegada: Date | null; salida: Date | null; llegada_boliche: Date | null }[]>`
      select llegada, salida, llegada_boliche from attendance where event_id = ${eventoId} and user_id = ${userId} for update
    `;
    // Salida: ya había llegado (a la previa) y ahora escanea en el boliche
    if (alBoliche && previas[0]?.llegada && !previas[0].llegada_boliche) {
      await tx`
        update attendance set boliche = true, llegada_boliche = ${at}, ultimo_scan_at = ${at},
          salida = null, salida_automatica = false, origen_salida = null
        where event_id = ${eventoId} and user_id = ${userId}
      `;
      return { tipo: "boliche" } as const;
    }
    if (previas[0]?.llegada) {
      await tx`update attendance set ultimo_scan_at = ${at} where event_id = ${eventoId} and user_id = ${userId}`;
      return { tipo: "ya", llegada: previas[0].llegada } as const;
    }
    // Salidas: a qué parte llegó (la previa o, si ya se fueron, directo al boliche)
    const previa = salida ? !alBoliche : null;
    const boliche = salida ? alBoliche : null;
    const llegadaBoliche = alBoliche ? at : null;
    if (previas[0]) {
      await tx`
        update attendance set llegada = ${at}, origen_llegada = ${origen}, ultimo_scan_at = ${at},
          previa = ${previa}, boliche = ${boliche}, llegada_boliche = ${llegadaBoliche}
        where event_id = ${eventoId} and user_id = ${userId}
      `;
    } else {
      await tx`
        insert into attendance (event_id, user_id, llegada, origen_llegada, ultimo_scan_at, previa, boliche, llegada_boliche)
        values (${eventoId}, ${userId}, ${at}, ${origen}, ${at}, ${previa}, ${boliche}, ${llegadaBoliche})
      `;
    }
    // Si vino sin estar invitado, queda como invitado (para la asistencia)
    await tx`insert into invitations (event_id, user_id) values (${eventoId}, ${userId}) on conflict do nothing`;
    await tx`update events set estado = 'en_curso' where id = ${eventoId} and estado = 'programado'`;
    await asegurarAnfitrion(tx, eventoId, e);
    // El que fue directo al boliche se mide contra la hora del boliche
    const referencia = salida ? horaDeReferencia(e, !alBoliche) : e.hora_citada;
    const tardanzaMin = Math.max(0, Math.round((at.getTime() - referencia.getTime()) / 60_000));
    return { tipo: "llegada", tardanzaMin, parte: salida ? (alBoliche ? "boliche" : "previa") : undefined } as const;
  });
}

export type ResultadoSimple = { ok: true } | { ok: false; error: string };

/** Salidas: termina cuando se va el último. Devuelve la hora en que terminó (o null si queda gente). */
async function terminarSiSeFueronTodos(tx: ISql, eventoId: string, e: EventoBloqueado, actorId: string): Promise<Date | null> {
  const [{ quedan, ultima }] = await tx<{ quedan: number; ultima: Date | null }[]>`
    select count(*) filter (where salida is null)::int as quedan, max(salida) as ultima
    from attendance where event_id = ${eventoId} and llegada is not null
  `;
  if (quedan > 0 || !ultima) return null;
  const fin = ultima.getTime() < e.hora_citada.getTime() ? e.hora_citada : ultima;
  await tx`
    update events set hora_pinche = ${fin}, pinchado_por = ${actorId}, estado = 'pinchado', actualizado_at = now()
    where id = ${eventoId}
  `;
  await registrarAuditoria(tx, {
    actor_id: actorId,
    accion: "pinchar",
    event_id: eventoId,
    campo: "ultimo_se_fue",
    despues: fin.toISOString(),
  });
  return fin;
}

/** Cualquiera puede marcar que alguien se fue. Queda registrado quién lo marcó. */
export async function marcarSalida(
  eventoId: string,
  userId: string,
  actorId: string,
  at: Date,
): Promise<ResultadoSimple & { termino?: Date }> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e) return { ok: false, error: "Ese evento no existe." } as const;
    if (!abierto(e)) return { ok: false, error: "La juntada ya está cerrada." } as const;
    const salida = e.tipo === "salida";
    if (e.anfitrion_id === userId && !salida) return { ok: false, error: "El anfitrión no se va: está en su casa." } as const;
    // En una salida, el de la previa también se va (del boliche): necesita su fila de llegada
    if (salida) await asegurarAnfitrion(tx, eventoId, e);
    const filas = await tx<{ llegada: Date | null; salida: Date | null; llegada_boliche: Date | null }[]>`
      select llegada, salida, llegada_boliche from attendance where event_id = ${eventoId} and user_id = ${userId} for update
    `;
    const a = filas[0];
    if (!a?.llegada) return { ok: false, error: "Esa persona no tiene marcada la llegada." } as const;
    if (a.salida) return { ok: false, error: "Ya estaba marcado que se fue." } as const;
    const hora = at.getTime() < a.llegada.getTime() ? a.llegada : at;
    // Yendo al boliche: el que se va antes de llegar, al final no fue al boliche
    const noLlegoAlBoliche = salida && faseSalida(e) === "en_camino" && !a.llegada_boliche;
    await tx`
      update attendance set salida = ${hora}, salida_automatica = false, origen_salida = 'boton',
        boliche = case when ${noLlegoAlBoliche} then false else boliche end
      where event_id = ${eventoId} and user_id = ${userId}
    `;
    await registrarAuditoria(tx, {
      actor_id: actorId,
      accion: "marcar_salida",
      event_id: eventoId,
      user_id: userId,
      campo: "salida",
      despues: hora.toISOString(),
    });

    // Salida: termina cuando se va el último del boliche
    if (salida) {
      const fin = await terminarSiSeFueronTodos(tx, eventoId, e, actorId);
      if (fin) return { ok: true, termino: fin } as const;
    }
    return { ok: true } as const;
  });
}

/**
 * Salidas: "Nos vamos al boliche". Termina la previa: los que van quedan yendo al boliche
 * y a los que no van se les marca la salida a esa hora.
 */
export async function nosVamosAlBoliche(
  eventoId: string,
  van: string[],
  actorId: string,
  at: Date,
): Promise<ResultadoSimple & { termino?: Date }> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e) return { ok: false, error: "Ese evento no existe." } as const;
    if (!abierto(e)) return { ok: false, error: "La salida ya terminó." } as const;
    if (e.tipo !== "salida" || faseSalida(e) !== "previa") return { ok: false, error: "Ya se fueron de la previa." } as const;
    if (at.getTime() < e.hora_citada.getTime()) return { ok: false, error: "Todavía no empezó la previa." } as const;
    await asegurarAnfitrion(tx, eventoId, e);
    await tx`update events set fin_previa = ${at}, estado = 'en_curso', actualizado_at = now() where id = ${eventoId}`;
    await tx`
      update attendance set boliche = true
      where event_id = ${eventoId} and llegada is not null and salida is null and user_id = any(${van}::uuid[])
    `;
    await tx`
      update attendance set salida = greatest(${at}::timestamptz, llegada), salida_automatica = false, origen_salida = 'boton',
        boliche = false
      where event_id = ${eventoId} and llegada is not null and salida is null and not (user_id = any(${van}::uuid[]))
    `;
    await registrarAuditoria(tx, {
      actor_id: actorId,
      accion: "fin_previa",
      event_id: eventoId,
      campo: "fin_previa",
      despues: at.toISOString(),
    });
    const fin = await terminarSiSeFueronTodos(tx, eventoId, e, actorId);
    return fin ? ({ ok: true, termino: fin } as const) : ({ ok: true } as const);
  });
}

/** Salidas: "Llegamos al boliche". Los que venían de la previa quedan en el boliche a esa hora. */
export async function llegamosAlBoliche(eventoId: string, actorId: string, at: Date): Promise<ResultadoSimple> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e) return { ok: false, error: "Ese evento no existe." } as const;
    if (!abierto(e)) return { ok: false, error: "La salida ya terminó." } as const;
    if (e.tipo !== "salida" || faseSalida(e) !== "en_camino") return { ok: false, error: "Ya estaban en el boliche." } as const;
    const desde = e.fin_previa && at.getTime() < e.fin_previa.getTime() ? e.fin_previa : at;
    await tx`update events set inicio_boliche = ${desde}, actualizado_at = now() where id = ${eventoId}`;
    await tx`
      update attendance set llegada_boliche = ${desde}
      where event_id = ${eventoId} and boliche and llegada_boliche is null and salida is null
    `;
    await registrarAuditoria(tx, {
      actor_id: actorId,
      accion: "inicio_boliche",
      event_id: eventoId,
      campo: "inicio_boliche",
      despues: desde.toISOString(),
    });
    return { ok: true } as const;
  });
}

export async function deshacerSalida(eventoId: string, userId: string, actorId: string): Promise<ResultadoSimple> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e || !abierto(e)) return { ok: false, error: "La juntada ya está cerrada." } as const;
    const filas = await tx<{ salida: Date | null }[]>`
      select salida from attendance where event_id = ${eventoId} and user_id = ${userId} for update
    `;
    if (!filas[0]?.salida) return { ok: true } as const;
    // Salida que ya dejó la previa: el que vuelve a estar, está en el boliche (o yendo)
    const vuelveAlBoliche = e.tipo === "salida" && !!e.fin_previa;
    await tx`
      update attendance set salida = null, origen_salida = null, salida_automatica = false,
        boliche = case when ${vuelveAlBoliche} then true else boliche end
      where event_id = ${eventoId} and user_id = ${userId}
    `;
    await registrarAuditoria(tx, {
      actor_id: actorId,
      accion: "deshacer_salida",
      event_id: eventoId,
      user_id: userId,
      campo: "salida",
      antes: filas[0].salida.toISOString(),
    });
    return { ok: true } as const;
  });
}

/**
 * Pinchó: se cierra la juntada. Los que llegaron y no se fueron quedan con
 * salida = hora de pinche, marcada como automática (no cuenta como irse antes).
 */
export async function pinchar(eventoId: string, actorId: string, at: Date): Promise<ResultadoSimple> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e) return { ok: false, error: "Ese evento no existe." } as const;
    if (!abierto(e)) return { ok: false, error: "La juntada ya está cerrada." } as const;
    if (at.getTime() < e.hora_citada.getTime()) {
      return { ok: false, error: "La hora del pinche no puede ser antes de la hora citada." } as const;
    }
    const [{ ultima }] = await tx<{ ultima: Date | null }[]>`
      select max(llegada) as ultima from attendance where event_id = ${eventoId}
    `;
    if (ultima && ultima.getTime() > at.getTime()) {
      return { ok: false, error: "Hay gente que llegó después de esa hora. Revisá la hora del pinche." } as const;
    }
    await asegurarAnfitrion(tx, eventoId, e);
    // Los que siguen ahí (o con una salida cargada después del pinche) se van con el pinche
    await tx`
      update attendance set salida = ${at}, salida_automatica = true, origen_salida = 'pinche'
      where event_id = ${eventoId} and llegada is not null and (salida is null or salida > ${at})
    `;
    await tx`
      update events set hora_pinche = ${at}, pinchado_por = ${actorId}, estado = 'pinchado', actualizado_at = now()
      where id = ${eventoId}
    `;
    await registrarAuditoria(tx, {
      actor_id: actorId,
      accion: "pinchar",
      event_id: eventoId,
      despues: at.toISOString(),
    });
    return { ok: true } as const;
  });
}

export type FilaEnVivo = {
  user_id: string;
  llegada: Date | null;
  salida: Date | null;
  origen_llegada: string | null;
};

export async function asistenciaEnVivo(eventoId: string): Promise<FilaEnVivo[]> {
  return sql<FilaEnVivo[]>`
    select user_id, llegada, salida, origen_llegada::text from attendance
    where event_id = ${eventoId} order by llegada nulls last
  `;
}

/** Quién marcó cada salida (la última vez), para mostrarlo. */
export async function quienMarcoSalidas(eventoId: string): Promise<Map<string, string>> {
  const filas = await sql<{ user_id: string; actor_id: string }[]>`
    select distinct on (user_id) user_id, actor_id from audit_log
    where event_id = ${eventoId} and accion = 'marcar_salida'
    order by user_id, at desc
  `;
  return new Map(filas.map((f) => [f.user_id, f.actor_id]));
}

// ---------------------------------------------------------------------
// Correcciones a mano y carga retroactiva

export type FilaManual = {
  user_id: string;
  fue: boolean;
  llegada: Date | null;
  salida: Date | null;
  /** Salidas: a qué partes fue y cuándo llegó al boliche (undefined en las demás juntadas). */
  previa?: boolean | null;
  boliche?: boolean | null;
  llegada_boliche?: Date | null;
};

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export async function guardarAsistenciaManual(
  eventoId: string,
  actorId: string,
  filas: FilaManual[],
  opciones: {
    cerrar: boolean;
    horaPinche: Date | null;
    /** Salidas con previa: cuándo se fueron de la previa y cuándo entraron al boliche */
    finPrevia?: Date | null;
    inicioBoliche?: Date | null;
  },
): Promise<ResultadoSimple> {
  return sql.begin(async (tx) => {
    const e = await eventoParaActualizar(tx, eventoId);
    if (!e) return { ok: false, error: "Ese evento no existe." } as const;
    if (e.estado === "cancelado") return { ok: false, error: "El evento está cancelado." } as const;
    const [ev] = await tx<{ es_retroactivo: boolean; hora_pinche: Date | null }[]>`
      select es_retroactivo, hora_pinche from events where id = ${eventoId}
    `;
    const origen = ev.es_retroactivo ? "retro" : "manual";
    const pinche = opciones.horaPinche ?? ev.hora_pinche;
    if (pinche && pinche.getTime() < e.hora_citada.getTime()) {
      return { ok: false, error: "La hora del pinche no puede ser antes de la hora citada." } as const;
    }

    const actuales = new Map(
      (
        await tx<
          {
            user_id: string;
            llegada: Date | null;
            salida: Date | null;
            previa: boolean | null;
            boliche: boolean | null;
            llegada_boliche: Date | null;
          }[]
        >`
          select user_id, llegada, salida, previa, boliche, llegada_boliche from attendance where event_id = ${eventoId} for update
        `
      ).map((a) => [a.user_id, a]),
    );

    for (const f of filas) {
      if (f.llegada && f.salida && f.salida.getTime() < f.llegada.getTime()) {
        return { ok: false, error: "Hay una salida anterior a la llegada. Revisá los horarios." } as const;
      }
      if (pinche && f.llegada && f.llegada.getTime() > pinche.getTime()) {
        return { ok: false, error: "Hay una llegada después del pinche. Revisá los horarios." } as const;
      }
      if (f.llegada_boliche && f.llegada && f.llegada_boliche.getTime() < f.llegada.getTime()) {
        return { ok: false, error: "Hay alguien que llegó al boliche antes que a la previa. Revisá los horarios." } as const;
      }
      if (f.llegada_boliche && f.salida && f.salida.getTime() < f.llegada_boliche.getTime()) {
        return { ok: false, error: "Hay una salida anterior a la llegada al boliche. Revisá los horarios." } as const;
      }
      const antes = actuales.get(f.user_id);
      const esAnfitrion = e.anfitrion_id === f.user_id;

      if (!f.fue && antes) {
        await tx`delete from attendance where event_id = ${eventoId} and user_id = ${f.user_id}`;
        await registrarAuditoria(tx, {
          actor_id: actorId,
          accion: "corregir_asistencia",
          event_id: eventoId,
          user_id: f.user_id,
          campo: "fue",
          antes: "sí",
          despues: "no",
        });
        continue;
      }
      if (!f.fue) continue;

      const llegada = esAnfitrion ? e.hora_citada : f.llegada;
      // El anfitrión no se va (está en su casa), salvo en una salida: ahí también se va del boliche
      const salida = esAnfitrion && e.tipo !== "salida" ? (antes?.salida ?? null) : f.salida;
      const esSalida = f.previa !== undefined;
      const previa = esSalida ? (f.previa ?? null) : (antes?.previa ?? null);
      const boliche = esSalida ? (f.boliche ?? null) : (antes?.boliche ?? null);
      const llegadaBoliche = esSalida ? (f.llegada_boliche ?? null) : (antes?.llegada_boliche ?? null);
      if (!antes) {
        await tx`
          insert into attendance (event_id, user_id, llegada, salida, origen_llegada, origen_salida, editado_manual,
                                  previa, boliche, llegada_boliche)
          values (${eventoId}, ${f.user_id}, ${llegada}, ${salida},
                  ${llegada ? (esAnfitrion ? "anfitrion" : origen) : null}, ${salida ? origen : null}, ${!ev.es_retroactivo},
                  ${previa}, ${boliche}, ${llegadaBoliche})
        `;
        await tx`insert into invitations (event_id, user_id) values (${eventoId}, ${f.user_id}) on conflict do nothing`;
        await registrarAuditoria(tx, {
          actor_id: actorId,
          accion: "corregir_asistencia",
          event_id: eventoId,
          user_id: f.user_id,
          campo: "fue",
          antes: "no",
          despues: "sí",
        });
        continue;
      }
      if (esAnfitrion && e.tipo !== "salida") continue;
      const cambioLlegada = iso(antes.llegada) !== iso(llegada);
      const cambioSalida = iso(antes.salida) !== iso(salida);
      // Salidas: qué partes y la llegada al boliche
      const cambios: [string, string | null, string | null][] = esSalida
        ? (
            [
              [
                "previa",
                antes.previa === null ? null : antes.previa ? "sí" : "no",
                previa === null ? null : previa ? "sí" : "no",
              ],
              [
                "boliche",
                antes.boliche === null ? null : antes.boliche ? "sí" : "no",
                boliche === null ? null : boliche ? "sí" : "no",
              ],
              ["llegada_boliche", iso(antes.llegada_boliche), iso(llegadaBoliche)],
            ] as [string, string | null, string | null][]
          ).filter(([, a, d]) => a !== d)
        : [];
      if (cambios.length > 0) {
        await tx`
          update attendance set previa = ${previa}, boliche = ${boliche}, llegada_boliche = ${llegadaBoliche},
            editado_manual = editado_manual or ${!ev.es_retroactivo}
          where event_id = ${eventoId} and user_id = ${f.user_id}
        `;
        for (const [campo, a, d] of cambios) {
          // Las filas viejas sin marcar (null) no se anotan como cambio
          if (a === null && campo !== "llegada_boliche") continue;
          await registrarAuditoria(tx, {
            actor_id: actorId,
            accion: "corregir_asistencia",
            event_id: eventoId,
            user_id: f.user_id,
            campo,
            antes: a,
            despues: d,
          });
        }
      }
      if (!cambioLlegada && !cambioSalida) continue;
      await tx`
        update attendance set
          llegada = ${llegada}, salida = ${salida},
          origen_llegada = case when ${cambioLlegada} then ${llegada ? origen : null}::origen_horario else origen_llegada end,
          origen_salida = case when ${cambioSalida} then ${salida ? origen : null}::origen_horario else origen_salida end,
          salida_automatica = case when ${cambioSalida} then false else salida_automatica end,
          editado_manual = editado_manual or ${!ev.es_retroactivo}
        where event_id = ${eventoId} and user_id = ${f.user_id}
      `;
      if (cambioLlegada) {
        await registrarAuditoria(tx, {
          actor_id: actorId,
          accion: "corregir_asistencia",
          event_id: eventoId,
          user_id: f.user_id,
          campo: "llegada",
          antes: iso(antes.llegada),
          despues: iso(llegada),
        });
      }
      if (cambioSalida) {
        await registrarAuditoria(tx, {
          actor_id: actorId,
          accion: "corregir_asistencia",
          event_id: eventoId,
          user_id: f.user_id,
          campo: "salida",
          antes: iso(antes.salida),
          despues: iso(salida),
        });
      }
    }

    // Salidas: cuándo se fueron de la previa y cuándo entraron al boliche
    for (const [campo, nuevo] of [
      ["fin_previa", opciones.finPrevia],
      ["inicio_boliche", opciones.inicioBoliche],
    ] as const) {
      if (nuevo === undefined) continue;
      const anterior = campo === "fin_previa" ? e.fin_previa : e.inicio_boliche;
      if (iso(anterior) === iso(nuevo)) continue;
      if (campo === "fin_previa") await tx`update events set fin_previa = ${nuevo} where id = ${eventoId}`;
      else await tx`update events set inicio_boliche = ${nuevo} where id = ${eventoId}`;
      await registrarAuditoria(tx, {
        actor_id: actorId,
        accion: "corregir_asistencia",
        event_id: eventoId,
        campo,
        antes: iso(anterior),
        despues: iso(nuevo),
      });
    }

    if (opciones.horaPinche && iso(opciones.horaPinche) !== iso(ev.hora_pinche)) {
      await tx`update events set hora_pinche = ${opciones.horaPinche} where id = ${eventoId}`;
      await registrarAuditoria(tx, {
        actor_id: actorId,
        accion: "corregir_pinche",
        event_id: eventoId,
        campo: "hora_pinche",
        antes: iso(ev.hora_pinche),
        despues: iso(opciones.horaPinche),
      });
    }
    if (opciones.cerrar && abierto(e)) {
      if (pinche) {
        await tx`
          update attendance set salida = ${pinche}, salida_automatica = true, origen_salida = 'pinche'
          where event_id = ${eventoId} and llegada is not null and salida is null
        `;
      }
      await tx`update events set estado = 'pinchado', pinchado_por = ${actorId}, actualizado_at = now() where id = ${eventoId}`;
      await registrarAuditoria(tx, {
        actor_id: actorId,
        accion: "cerrar_evento",
        event_id: eventoId,
        despues: iso(pinche),
      });
    }
    return { ok: true } as const;
  });
}

/** Juntadas que siguen abiertas pasadas las horas de aviso desde la hora citada. */
export async function eventosSinCerrar(grupoId: string, horasAviso: number) {
  return sql<
    {
      id: string;
      tipo: TipoEvento;
      subtipo: string | null;
      titulo: string | null;
      lugar: string | null;
      hora_citada: Date;
      anfitrion_id: string | null;
      creado_por: string;
      qr_abierto_por: string | null;
    }[]
  >`
    select id, tipo, subtipo, titulo, lugar, hora_citada, anfitrion_id, creado_por, qr_abierto_por
    from events
    where grupo_id = ${grupoId} and estado in ('programado', 'en_curso')
      and coalesce(fecha_fin, hora_citada) + make_interval(hours => ${horasAviso}) < now()
    order by hora_citada
  `;
}

/** Historial de correcciones de un evento (para mostrar en la pantalla de asistencia). */
export async function correccionesDe(eventoId: string) {
  return sql<
    {
      actor_id: string | null;
      accion: string;
      user_id: string | null;
      campo: string | null;
      antes: string | null;
      despues: string | null;
      at: Date;
    }[]
  >`
    select actor_id, accion, user_id, campo, antes, despues, at from audit_log
    where event_id = ${eventoId} and accion in ('corregir_asistencia', 'corregir_pinche', 'marcar_salida', 'deshacer_salida', 'pinchar', 'cerrar_evento')
    order by at desc limit 50
  `;
}

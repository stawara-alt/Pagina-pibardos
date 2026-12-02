import "server-only";
import bcrypt from "bcryptjs";
import { asegurarEsquema, sql } from "../db";
import type { Rol, Usuario } from "../tipos";

const columnas = () => sql`
  id, grupo_id, nombre, apodo, color, telefono, cumple, rol, activo,
  case when foto is not null then foto_version end as foto_version
`;

export async function listarUsuarios(grupoId: string, opciones: { incluirInactivos?: boolean } = {}): Promise<Usuario[]> {
  await asegurarEsquema();
  return sql<Usuario[]>`
    select ${columnas()} from users
    where grupo_id = ${grupoId} and not pendiente ${opciones.incluirInactivos ? sql`` : sql`and activo`}
    order by activo desc, coalesce(nullif(apodo, ''), nombre)
  `;
}

export async function usuarioPorId(id: string, grupoId: string): Promise<Usuario | null> {
  await asegurarEsquema();
  const filas = await sql<Usuario[]>`select ${columnas()} from users where id = ${id} and grupo_id = ${grupoId} and not pendiente`;
  return filas[0] ?? null;
}

export async function cantidadAdminsActivos(grupoId: string): Promise<number> {
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from users where grupo_id = ${grupoId} and rol = 'admin' and activo
  `;
  return n;
}

export type DatosUsuario = {
  nombre: string;
  apodo: string | null;
  color: string;
  telefono: string | null;
  cumple: string | null;
};

export async function hashearPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, 10);
}

export async function crearUsuario(grupoId: string, datos: DatosUsuario & { pin: string; rol: Rol }): Promise<string> {
  const pinHash = await hashearPin(datos.pin);
  const [{ id }] = await sql<{ id: string }[]>`
    insert into users (grupo_id, nombre, apodo, color, telefono, cumple, pin_hash, rol)
    values (${grupoId}, ${datos.nombre}, ${datos.apodo}, ${datos.color}, ${datos.telefono},
            ${datos.cumple}, ${pinHash}, ${datos.rol})
    returning id
  `;
  return id;
}

export async function actualizarDatosUsuario(id: string, datos: DatosUsuario): Promise<void> {
  await sql`
    update users set
      nombre = ${datos.nombre}, apodo = ${datos.apodo}, color = ${datos.color},
      telefono = ${datos.telefono}, cumple = ${datos.cumple}
    where id = ${id}
  `;
}

// ---------------------------------------------------------------------
// Login con PIN y bloqueo por intentos fallidos

export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

export type ResultadoLogin =
  | { ok: true; usuario: { id: string; session_version: number } }
  | { ok: false; motivo: "no_existe" | "bloqueado" | "pin_incorrecto"; minutos?: number; restantes?: number };

export async function verificarPin(userId: string, pin: string, ahora = new Date()): Promise<ResultadoLogin> {
  const filas = await sql<
    { id: string; pin_hash: string; intentos_fallidos: number; bloqueado_hasta: Date | null; session_version: number }[]
  >`
    select id, pin_hash, intentos_fallidos, bloqueado_hasta, session_version
    from users where id = ${userId} and activo
  `;
  const u = filas[0];
  if (!u) return { ok: false, motivo: "no_existe" };

  if (u.bloqueado_hasta && u.bloqueado_hasta.getTime() > ahora.getTime()) {
    const minutos = Math.ceil((u.bloqueado_hasta.getTime() - ahora.getTime()) / 60_000);
    return { ok: false, motivo: "bloqueado", minutos };
  }

  const correcto = await bcrypt.compare(pin, u.pin_hash);
  if (correcto) {
    await sql`update users set intentos_fallidos = 0, bloqueado_hasta = null where id = ${u.id}`;
    return { ok: true, usuario: { id: u.id, session_version: u.session_version } };
  }

  // Si venía de un bloqueo ya vencido, arranca de cero.
  const previos = u.bloqueado_hasta ? 0 : u.intentos_fallidos;
  const intentos = previos + 1;
  if (intentos >= MAX_INTENTOS) {
    const hasta = new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60_000);
    await sql`update users set intentos_fallidos = 0, bloqueado_hasta = ${hasta} where id = ${u.id}`;
    return { ok: false, motivo: "bloqueado", minutos: MINUTOS_BLOQUEO };
  }
  await sql`update users set intentos_fallidos = ${intentos}, bloqueado_hasta = null where id = ${u.id}`;
  return { ok: false, motivo: "pin_incorrecto", restantes: MAX_INTENTOS - intentos };
}

export async function cambiarPin(userId: string, pinNuevo: string): Promise<void> {
  const hash = await hashearPin(pinNuevo);
  await sql`update users set pin_hash = ${hash}, intentos_fallidos = 0, bloqueado_hasta = null where id = ${userId}`;
}

/** Invalida todas las sesiones abiertas de esa persona. Devuelve la nueva versión. */
export async function cerrarSesionesDe(userId: string): Promise<number> {
  const [{ session_version }] = await sql<{ session_version: number }[]>`
    update users set session_version = session_version + 1 where id = ${userId}
    returning session_version
  `;
  return session_version;
}

export async function cambiarRolYEstado(userId: string, rol: Rol, activo: boolean): Promise<void> {
  await sql`update users set rol = ${rol}, activo = ${activo} where id = ${userId}`;
}

// ---------------------------------------------------------------------
// Fotos de perfil

export async function guardarFoto(userId: string, bytes: Buffer, tipo: string): Promise<void> {
  await asegurarEsquema();
  await sql`
    update users set foto = ${bytes}, foto_tipo = ${tipo}, foto_version = foto_version + 1
    where id = ${userId}
  `;
}

export async function quitarFoto(userId: string): Promise<void> {
  await asegurarEsquema();
  await sql`update users set foto = null, foto_tipo = null, foto_version = foto_version + 1 where id = ${userId}`;
}

export async function leerFoto(userId: string): Promise<{ bytes: Buffer; tipo: string; version: number } | null> {
  await asegurarEsquema();
  const filas = await sql<{ foto: Buffer | null; foto_tipo: string | null; foto_version: number }[]>`
    select foto, foto_tipo, foto_version from users where id = ${userId}
  `;
  const f = filas[0];
  if (!f?.foto) return null;
  return { bytes: f.foto, tipo: f.foto_tipo ?? "image/jpeg", version: f.foto_version };
}

// ---------------------------------------------------------------------
// Pedidos para entrar: la persona carga sus datos y su PIN, y queda
// pendiente (sin poder entrar) hasta que un admin la aprueba.

/** Pedidos pendientes, del más viejo al más nuevo. */
export async function listarPendientes(grupoId: string): Promise<Usuario[]> {
  await asegurarEsquema();
  return sql<Usuario[]>`
    select ${columnas()} from users
    where grupo_id = ${grupoId} and pendiente
    order by creado_at
  `;
}

export const MAX_PENDIENTES = 10;

export async function crearPedido(
  grupoId: string,
  datos: DatosUsuario & { pin: string },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  await asegurarEsquema();
  const pinHash = await hashearPin(datos.pin);
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${grupoId}))`;
    const [{ pendientes, repetido }] = await tx<{ pendientes: number; repetido: boolean }[]>`
      select
        count(*) filter (where pendiente)::int as pendientes,
        coalesce(bool_or(lower(nombre) = lower(${datos.nombre})
          or (${datos.apodo}::text is not null and lower(coalesce(apodo, '')) = lower(${datos.apodo}))), false) as repetido
      from users where grupo_id = ${grupoId}
    `;
    if (repetido) {
      return { ok: false, error: "Ya hay alguien con ese nombre o apodo en el grupo. Si sos vos, elegite de la lista; si no, usá otro." } as const;
    }
    if (pendientes >= MAX_PENDIENTES) {
      return { ok: false, error: "Hay demasiados pedidos esperando. Pedile a un admin que los revise y probá de nuevo." } as const;
    }
    const [{ id }] = await tx<{ id: string }[]>`
      insert into users (grupo_id, nombre, apodo, color, telefono, cumple, pin_hash, rol, activo, pendiente)
      values (${grupoId}, ${datos.nombre}, ${datos.apodo}, ${datos.color}, ${datos.telefono}, ${datos.cumple},
              ${pinHash}, 'normal', false, true)
      returning id
    `;
    return { ok: true, id } as const;
  });
}

/** Aprueba un pedido: desde ahora entra con el PIN que eligió. Devuelve la persona, o null si no había pedido. */
export async function aprobarPedido(id: string, grupoId: string): Promise<Usuario | null> {
  const filas = await sql<Usuario[]>`
    update users set pendiente = false, activo = true
    where id = ${id} and grupo_id = ${grupoId} and pendiente
    returning ${columnas()}
  `;
  return filas[0] ?? null;
}

/** Rechaza un pedido: se borra (todavía no tiene nada cargado). */
export async function rechazarPedido(id: string, grupoId: string): Promise<void> {
  await sql`delete from users where id = ${id} and grupo_id = ${grupoId} and pendiente`;
}

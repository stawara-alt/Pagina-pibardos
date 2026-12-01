import "server-only";
import { asegurarEsquema, sql } from "../db";
import { hashearPin, type DatosUsuario } from "./usuarios";

export type GrupoPublico = { id: string; codigo: string; nombre: string };

export async function grupoPorCodigo(codigo: string): Promise<GrupoPublico | null> {
  await asegurarEsquema();
  const filas = await sql<GrupoPublico[]>`select id, codigo, nombre from grupos where codigo = ${codigo}`;
  return filas[0] ?? null;
}

export async function grupoPorId(id: string): Promise<GrupoPublico | null> {
  await asegurarEsquema();
  const filas = await sql<GrupoPublico[]>`select id, codigo, nombre from grupos where id = ${id}`;
  return filas[0] ?? null;
}

/** Grupo al que pertenece un evento (para el login desde un link de WhatsApp o un QR). */
export async function grupoDeEvento(eventoId: string): Promise<GrupoPublico | null> {
  await asegurarEsquema();
  const filas = await sql<GrupoPublico[]>`
    select g.id, g.codigo, g.nombre from events e join grupos g on g.id = e.grupo_id where e.id = ${eventoId}
  `;
  return filas[0] ?? null;
}

/** Crea un grupo nuevo con su primer admin. */
export async function crearGrupoConAdmin(
  grupo: { codigo: string; nombre: string },
  admin: DatosUsuario & { pin: string },
): Promise<{ ok: true; userId: string; sessionVersion: number; grupoId: string } | { ok: false; error: string }> {
  await asegurarEsquema();
  const pinHash = await hashearPin(admin.pin);
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(424243)`;
    const usado = await tx`select 1 from grupos where codigo = ${grupo.codigo}`;
    if (usado.length) return { ok: false, error: `El código ${grupo.codigo} ya está en uso. Elegí otro.` } as const;
    const [g] = await tx<{ id: string }[]>`
      insert into grupos (codigo, nombre) values (${grupo.codigo}, ${grupo.nombre}) returning id
    `;
    const [u] = await tx<{ id: string; session_version: number }[]>`
      insert into users (grupo_id, nombre, apodo, color, telefono, cumple, pin_hash, rol)
      values (${g.id}, ${admin.nombre}, ${admin.apodo}, ${admin.color}, ${admin.telefono}, ${admin.cumple}, ${pinHash}, 'admin')
      returning id, session_version
    `;
    return { ok: true, userId: u.id, sessionVersion: u.session_version, grupoId: g.id } as const;
  });
}

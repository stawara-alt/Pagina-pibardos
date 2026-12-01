import "server-only";
import { cache } from "react";
import { asegurarEsquema, sql } from "../db";
import type { Configuracion } from "../tipos";

/** Datos y configuración del grupo. */
export const obtenerConfiguracion = cache(async (grupoId: string): Promise<Configuracion> => {
  await asegurarEsquema();
  const filas = await sql<Configuracion[]>`
    select id, codigo, nombre as nombre_grupo, tolerancia_min, umbral_salida_min, horas_aviso_pinche, horas_ultimo_momento
    from grupos where id = ${grupoId}
  `;
  if (!filas[0]) throw new Error("Grupo inexistente");
  return filas[0];
});

export async function guardarConfiguracion(
  grupoId: string,
  c: Omit<Configuracion, "id">,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const usado = await sql<{ id: string }[]>`select id from grupos where codigo = ${c.codigo} and id <> ${grupoId}`;
  if (usado.length) return { ok: false, error: `El código ${c.codigo} ya lo usa otro grupo. Elegí otro.` };
  await sql`
    update grupos set
      codigo = ${c.codigo}, nombre = ${c.nombre_grupo}, tolerancia_min = ${c.tolerancia_min},
      umbral_salida_min = ${c.umbral_salida_min}, horas_aviso_pinche = ${c.horas_aviso_pinche},
      horas_ultimo_momento = ${c.horas_ultimo_momento}
    where id = ${grupoId}
  `;
  return { ok: true };
}

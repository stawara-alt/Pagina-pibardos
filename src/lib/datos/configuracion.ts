import "server-only";
import { cache } from "react";
import { asegurarEsquema, sql } from "../db";
import { normalizarPuntos, sonDeFabrica, type ValoresPuntos } from "../calculos/puntos";
import type { Configuracion } from "../tipos";

/** Datos y configuración del grupo. */
export const obtenerConfiguracion = cache(async (grupoId: string): Promise<Configuracion> => {
  await asegurarEsquema();
  const filas = await sql<(Omit<Configuracion, "puntos" | "puntos_propios"> & { puntos: unknown })[]>`
    select id, codigo, nombre as nombre_grupo, tolerancia_min, umbral_salida_min, horas_aviso_pinche, horas_ultimo_momento,
      puntos, conteo_desde
    from grupos where id = ${grupoId}
  `;
  if (!filas[0]) throw new Error("Grupo inexistente");
  const puntos = normalizarPuntos(filas[0].puntos);
  return { ...filas[0], puntos, puntos_propios: !sonDeFabrica(puntos) };
});

/** Guarda los puntos del grupo (null = volver a los de fábrica). */
export async function guardarPuntos(grupoId: string, puntos: ValoresPuntos | null): Promise<void> {
  const valor = puntos && !sonDeFabrica(puntos) ? sql.json(puntos) : null;
  await sql`update grupos set puntos = ${valor} where id = ${grupoId}`;
}

/** Reinicia el conteo desde ahora (o lo saca, con null). No borra nada. */
export async function guardarConteoDesde(grupoId: string, desde: Date | null): Promise<void> {
  await sql`update grupos set conteo_desde = ${desde} where id = ${grupoId}`;
}

export async function guardarConfiguracion(
  grupoId: string,
  c: Omit<Configuracion, "id" | "puntos" | "puntos_propios" | "conteo_desde">,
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

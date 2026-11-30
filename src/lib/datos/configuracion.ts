import "server-only";
import { cache } from "react";
import { sql } from "../db";
import type { Configuracion } from "../tipos";

export const obtenerConfiguracion = cache(async (): Promise<Configuracion> => {
  const filas = await sql<Configuracion[]>`
    select nombre_grupo, tolerancia_min, umbral_salida_min, horas_aviso_pinche, horas_ultimo_momento
    from settings where id = 1
  `;
  return (
    filas[0] ?? {
      nombre_grupo: "Pibardos",
      tolerancia_min: 10,
      umbral_salida_min: 15,
      horas_aviso_pinche: 8,
      horas_ultimo_momento: 6,
    }
  );
});

export async function guardarConfiguracion(c: Configuracion): Promise<void> {
  await sql`
    insert into settings (id, nombre_grupo, tolerancia_min, umbral_salida_min, horas_aviso_pinche, horas_ultimo_momento)
    values (1, ${c.nombre_grupo}, ${c.tolerancia_min}, ${c.umbral_salida_min}, ${c.horas_aviso_pinche}, ${c.horas_ultimo_momento})
    on conflict (id) do update set
      nombre_grupo = excluded.nombre_grupo,
      tolerancia_min = excluded.tolerancia_min,
      umbral_salida_min = excluded.umbral_salida_min,
      horas_aviso_pinche = excluded.horas_aviso_pinche,
      horas_ultimo_momento = excluded.horas_ultimo_momento
  `;
}

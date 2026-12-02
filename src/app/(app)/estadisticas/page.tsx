import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cargando, Hoja, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { asistenciaPorMes, estadisticasPorPersona, mapaDeCalor, premios } from "@/lib/calculos/estadisticas";
import { tablaGeneral } from "@/lib/calculos/puntos";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { eventosParaCalculo, festejosDeCumple } from "@/lib/datos/estadisticas";
import { aniosConEventos } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios } from "@/lib/eventos-ui";
import { anio as anioDe, diaMes, mesDe, rangoAnio, rangoMes } from "@/lib/time";
import { Cumples } from "./Cumples";
import { Graficos } from "./Graficos";
import {
  anioDelPeriodo,
  enlace,
  leerPeriodo,
  MESES_CORTOS,
  periodoAnio,
  periodoMes,
  TIPOS,
  VISTAS,
  type Filtros,
  type Periodo,
  type Vista,
} from "./navegacion";
import { PorPersona } from "./PorPersona";
import { Premios } from "./Premios";
import { Tabla } from "./Tabla";

export const metadata: Metadata = { title: "Números" };

type Props = { searchParams: Promise<{ ver?: string; periodo?: string; anio?: string; tipo?: string; quien?: string }> };

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Desde y hasta de cada período (los cerrados en el futuro no existen, así que "hasta" puede quedar lejos). */
function rangoDe(p: Periodo, conteoDesde: Date | null): { desde: Date; hasta: Date } {
  const siempre = new Date("2100-01-01T00:00:00Z");
  switch (p.tipo) {
    case "anio":
      return rangoAnio(p.anio);
    case "mes":
      return rangoMes(p.anio, p.mes);
    case "historico":
      return { desde: new Date("2000-01-01T00:00:00Z"), hasta: siempre };
    case "reinicio":
      return { desde: conteoDesde ?? new Date("2000-01-01T00:00:00Z"), hasta: siempre };
  }
}

function nombrePeriodo(p: Periodo, conteoDesde: Date | null): string {
  switch (p.tipo) {
    case "anio":
      return `todo ${p.anio}`;
    case "mes":
      return `${MESES_LARGOS[p.mes - 1]} ${p.anio}`;
    case "historico":
      return "toda la historia del grupo";
    case "reinicio":
      return conteoDesde ? `desde el reinicio del ${diaMes(conteoDesde)}/${anioDe(conteoDesde)}` : "desde el reinicio";
  }
}

export default function PaginaNumeros({ searchParams }: Props) {
  return (
    <>
      <Titulo>Números</Titulo>
      <Suspense fallback={<Cargando lineas={5} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function Chip({ href, activo, children }: { href: string; activo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-bold whitespace-nowrap ${
        activo ? "bg-texto text-white" : "border border-linea bg-hoja text-apagado hover:text-tinta"
      }`}
    >
      {children}
    </Link>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const params = await searchParams;
  const config = await obtenerConfiguracion(yo.grupo_id);
  const ahora = new Date();
  const anioActual = anioDe(ahora);
  const hayReinicio = !!config.conteo_desde;
  // Si un admin reinició el conteo, se arranca mostrando "desde el reinicio"; si no, el año actual
  const porDefecto: Periodo = hayReinicio ? { clave: "reinicio", tipo: "reinicio" } : periodoAnio(anioActual);
  const vista = (VISTAS.find((v) => v.clave === params.ver)?.clave ?? "tabla") as Vista;
  let periodo = leerPeriodo(params.periodo ?? params.anio, porDefecto, hayReinicio);
  // Los cumples van por año
  if (vista === "cumples" && periodo.tipo !== "anio") periodo = periodoAnio(anioDelPeriodo(periodo, anioActual));
  const filtros: Filtros = {
    vista,
    periodo,
    porDefecto: porDefecto.clave,
    tipo: TIPOS.find((t) => t.valor === params.tipo)?.valor ?? null,
    quien: params.quien ?? null,
  };
  const { desde, hasta } = rangoDe(periodo, config.conteo_desde);

  const [eventos, usuarios, anios] = await Promise.all([
    eventosParaCalculo(yo.grupo_id, desde, hasta, filtros.tipo),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    aniosConEventos(yo.grupo_id),
  ]);
  const mapa = mapaUsuarios(usuarios);
  const opcionesAnio = [...new Set([anioActual, ...anios])].sort((a, b) => b - a);
  const sinDatos = eventos.length === 0 && filtros.vista !== "cumples";
  // Meses del año elegido (hasta el actual si es este año)
  const anioMeses = anioDelPeriodo(periodo, anioActual);
  const mesesDisponibles = Array.from({ length: anioMeses === anioActual ? mesDe(ahora) : 12 }, (_, i) => i + 1);
  const conMeses = filtros.vista !== "cumples" && (periodo.tipo === "anio" || periodo.tipo === "mes");

  return (
    <>
      <nav aria-label="Secciones de números" className="-mx-4 mb-3 overflow-x-auto border-b border-linea px-4">
        <ul className="flex gap-5">
          {VISTAS.map((v) => {
            const activo = v.clave === filtros.vista;
            return (
              <li key={v.clave}>
                <Link
                  href={enlace(filtros, { vista: v.clave })}
                  aria-current={activo ? "page" : undefined}
                  className={`-mb-px inline-flex min-h-11 items-center border-b-[3px] font-bold whitespace-nowrap ${
                    activo ? "border-tinta text-tinta" : "border-transparent text-apagado hover:text-texto"
                  }`}
                >
                  {v.texto}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-label="Período" className="-mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {hayReinicio && filtros.vista !== "cumples" && (
          <Chip href={enlace(filtros, { periodo: "reinicio" })} activo={periodo.tipo === "reinicio"}>
            Desde el reinicio
          </Chip>
        )}
        {opcionesAnio.map((a) => (
          <Chip
            key={a}
            href={enlace(filtros, { periodo: String(a) })}
            activo={(periodo.tipo === "anio" || periodo.tipo === "mes") && periodo.anio === a}
          >
            {a}
          </Chip>
        ))}
        {filtros.vista !== "cumples" && (
          <Chip href={enlace(filtros, { periodo: "todo" })} activo={periodo.tipo === "historico"}>
            Histórico
          </Chip>
        )}
      </nav>
      {conMeses && (
        <nav aria-label={`Meses de ${anioMeses}`} className="-mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4 pb-1">
          <Chip href={enlace(filtros, { periodo: String(anioMeses) })} activo={periodo.tipo === "anio"}>
            Todo el año
          </Chip>
          {mesesDisponibles.map((m) => {
            const p = periodoMes(anioMeses, m);
            return (
              <Chip key={m} href={enlace(filtros, { periodo: p.clave })} activo={periodo.clave === p.clave}>
                {MESES_CORTOS[m - 1]}
              </Chip>
            );
          })}
        </nav>
      )}
      {filtros.vista !== "cumples" && (
        <nav aria-label="Tipo de juntada" className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {TIPOS.map((t) => (
            <Chip key={t.texto} href={enlace(filtros, { tipo: t.valor })} activo={t.valor === filtros.tipo}>
              {t.texto}
            </Chip>
          ))}
        </nav>
      )}
      {filtros.vista !== "cumples" && (
        <p className="mb-4 text-sm font-semibold text-apagado first-letter:uppercase">
          Contando {nombrePeriodo(periodo, config.conteo_desde)}
          {filtros.tipo ? `, solo ${TIPOS.find((t) => t.valor === filtros.tipo)?.texto.toLowerCase()}` : ""}.
        </p>
      )}

      {sinDatos ? (
        <Hoja className="p-5">
          <p className="font-display text-2xl font-bold">Todavía no hay tantos anotados</p>
          <p className="mt-1 text-apagado">
            Los números se arman solos cada vez que una juntada se cierra (pincha). No hay ninguna cerrada en{" "}
            {nombrePeriodo(periodo, config.conteo_desde)}
            {filtros.tipo ? " de este tipo" : ""}.
          </p>
        </Hoja>
      ) : (
        <VistaElegida filtros={filtros} eventos={eventos} usuarios={usuarios} mapa={mapa} config={config} yoId={yo.id} ahora={ahora} />
      )}
    </>
  );
}

async function VistaElegida({
  filtros,
  eventos,
  usuarios,
  mapa,
  config,
  yoId,
  ahora,
}: {
  filtros: Filtros;
  eventos: Awaited<ReturnType<typeof eventosParaCalculo>>;
  usuarios: Awaited<ReturnType<typeof listarUsuarios>>;
  mapa: ReturnType<typeof mapaUsuarios>;
  config: Awaited<ReturnType<typeof obtenerConfiguracion>>;
  yoId: string;
  ahora: Date;
}) {
  switch (filtros.vista) {
    case "tabla":
      return <Tabla tabla={tablaGeneral(eventos, config)} eventos={eventos} usuarios={mapa} config={config} yoId={yoId} />;

    case "premios": {
      const stats = estadisticasPorPersona(eventos, config);
      return <Premios premios={premios(stats)} stats={new Map(stats.map((s) => [s.userId, s]))} usuarios={mapa} />;
    }

    case "personas": {
      const stats = new Map(estadisticasPorPersona(eventos, config).map((s) => [s.userId, s]));
      const tabla = tablaGeneral(eventos, config);
      // Se puede elegir a cualquiera que haya participado, más los activos
      const personas = usuarios.filter((u) => u.activo || stats.has(u.id));
      const elegido = personas.find((u) => u.id === filtros.quien) ?? personas.find((u) => u.id === yoId) ?? personas[0] ?? null;
      return (
        <PorPersona
          personas={personas}
          elegido={elegido}
          stats={elegido ? (stats.get(elegido.id) ?? null) : null}
          fila={elegido ? (tabla.filas.find((f) => f.userId === elegido.id) ?? null) : null}
          totalFilas={tabla.filas.length}
          eventos={eventos}
          usuarios={mapa}
          enlaceA={(id) => enlace(filtros, { quien: id })}
        />
      );
    }

    case "graficos":
      return (
        <Graficos
          stats={estadisticasPorPersona(eventos, config)}
          meses={asistenciaPorMes(eventos, config)}
          mapa={mapaDeCalor(eventos, config)}
          eventos={eventos}
          usuarios={mapa}
          tolerancia={config.tolerancia_min}
        />
      );

    case "cumples": {
      const anio = anioDelPeriodo(filtros.periodo, anioDe(ahora));
      const { desde, hasta } = rangoAnio(anio);
      const festejos = await festejosDeCumple(config.id, desde, hasta);
      return <Cumples personas={usuarios.filter((u) => u.activo)} festejos={festejos} anio={anio} ahora={ahora} usuarios={mapa} />;
    }
  }
}

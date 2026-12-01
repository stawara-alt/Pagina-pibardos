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
import { anio as anioDe, rangoAnio } from "@/lib/time";
import { Cumples } from "./Cumples";
import { Graficos } from "./Graficos";
import { enlace, TIPOS, VISTAS, type Filtros, type Vista } from "./navegacion";
import { PorPersona } from "./PorPersona";
import { Premios } from "./Premios";
import { Tabla } from "./Tabla";

export const metadata: Metadata = { title: "Números" };

type Props = { searchParams: Promise<{ ver?: string; anio?: string; tipo?: string; quien?: string }> };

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
  const ahora = new Date();
  const anioActual = anioDe(ahora);
  const filtros: Filtros = {
    vista: (VISTAS.find((v) => v.clave === params.ver)?.clave ?? "tabla") as Vista,
    anio: Number(params.anio) || anioActual,
    anioActual,
    tipo: TIPOS.find((t) => t.valor === params.tipo)?.valor ?? null,
    quien: params.quien ?? null,
  };
  const { desde, hasta } = rangoAnio(filtros.anio);

  const [eventos, usuarios, config, anios] = await Promise.all([
    eventosParaCalculo(yo.grupo_id, desde, hasta, filtros.tipo),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    obtenerConfiguracion(yo.grupo_id),
    aniosConEventos(yo.grupo_id),
  ]);
  const mapa = mapaUsuarios(usuarios);
  const opcionesAnio = [...new Set([anioActual, ...anios])].sort((a, b) => b - a);
  const sinDatos = eventos.length === 0 && filtros.vista !== "cumples";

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

      <nav aria-label="Filtros" className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {opcionesAnio.length > 1 &&
          opcionesAnio.map((a) => (
            <Chip key={a} href={enlace(filtros, { anio: a })} activo={a === filtros.anio}>
              {a}
            </Chip>
          ))}
        {opcionesAnio.length > 1 && filtros.vista !== "cumples" && <span className="mx-1 w-px shrink-0 bg-linea" aria-hidden />}
        {filtros.vista !== "cumples" &&
          TIPOS.map((t) => (
            <Chip key={t.texto} href={enlace(filtros, { tipo: t.valor })} activo={t.valor === filtros.tipo}>
              {t.texto}
            </Chip>
          ))}
      </nav>

      {sinDatos ? (
        <Hoja className="p-5">
          <p className="font-display text-2xl font-bold">Todavía no hay tantos anotados</p>
          <p className="mt-1 text-apagado">
            Los números se arman solos cada vez que una juntada se cierra (pincha). No hay ninguna cerrada en {filtros.anio}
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
      const { desde, hasta } = rangoAnio(filtros.anio);
      const festejos = await festejosDeCumple(config.id, desde, hasta);
      return <Cumples personas={usuarios.filter((u) => u.activo)} festejos={festejos} anio={filtros.anio} ahora={ahora} usuarios={mapa} />;
    }
  }
}

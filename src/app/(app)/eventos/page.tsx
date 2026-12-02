import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { borrarCanceladaAccion } from "@/app/acciones/eventos";
import { DeslizarParaBorrar } from "@/components/DeslizarParaBorrar";
import { FilaEvento } from "@/components/FilaEvento";
import { Cargando, Hoja, Subtitulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { aniosConEventos, listarPasados, listarVigentes, type EventoResumen } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { anio as anioDe, diaMes, mesAnio, rangoAnio } from "@/lib/time";
import type { Usuario } from "@/lib/tipos";

export const metadata: Metadata = { title: "Eventos" };

type Props = { searchParams: Promise<{ anio?: string }> };

export default function PaginaEventos({ searchParams }: Props) {
  return (
    <>
      <header className="mb-5 flex items-end justify-between gap-3">
        <h1 className="font-display text-[2.6rem] leading-[0.95] font-extrabold">Eventos</h1>
        <Link href="/e/nuevo" className={`${clasesBoton.primario} min-h-11 px-4`}>
          Nuevo
        </Link>
      </header>
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const ahora = new Date();
  const params = await searchParams;
  const anioActual = anioDe(ahora);
  const anio = Number(params.anio) || anioActual;
  const { desde, hasta } = rangoAnio(anio);

  const [vigentes, pasados, anios, usuarios] = await Promise.all([
    listarVigentes(yo.grupo_id, yo.id),
    listarPasados(yo.grupo_id, yo.id, desde, hasta),
    aniosConEventos(yo.grupo_id),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
  ]);
  const mapa = mapaUsuarios(usuarios);
  const opcionesAnio = [...new Set([anioActual, ...anios])].sort((a, b) => b - a);

  return (
    <>
      <Subtitulo>Próximos</Subtitulo>
      {vigentes.length === 0 ? (
        <p className="text-apagado">No hay nada programado.</p>
      ) : (
        <Hoja>
          <ul className="divide-y divide-linea">
            {vigentes.map((e) => (
              <li key={e.id}>
                <FilaEvento evento={e} usuarios={mapa} ahora={ahora} />
              </li>
            ))}
          </ul>
        </Hoja>
      )}

      <Subtitulo
        extra={
          opcionesAnio.length > 1 && (
            <nav aria-label="Año" className="flex gap-1">
              {opcionesAnio.map((a) => (
                <Link
                  key={a}
                  href={a === anioActual ? "/eventos" : `/eventos?anio=${a}`}
                  aria-current={a === anio ? "page" : undefined}
                  className={`rounded-full px-3 py-1 text-sm font-bold ${
                    a === anio ? "bg-tinta text-white" : "text-apagado hover:text-tinta"
                  }`}
                >
                  {a}
                </Link>
              ))}
            </nav>
          )
        }
      >
        Pasados
      </Subtitulo>
      {pasados.length === 0 ? (
        <p className="text-apagado">No hay eventos pasados en {anio}.</p>
      ) : (
        <>
          {yo.rol === "admin" && pasados.some((e) => e.estado === "cancelado") && (
            <p className="-mt-1 mb-3 px-1 text-sm text-apagado">
              Deslizá una juntada cancelada hacia la izquierda para borrarla.
            </p>
          )}
          <PorMes eventos={pasados} usuarios={mapa} ahora={ahora} puedeBorrar={yo.rol === "admin"} />
        </>
      )}
    </>
  );
}

function PorMes({
  eventos,
  usuarios,
  ahora,
  puedeBorrar,
}: {
  eventos: EventoResumen[];
  usuarios: Map<string, Usuario>;
  ahora: Date;
  puedeBorrar: boolean;
}) {
  const grupos: { mes: string; eventos: EventoResumen[] }[] = [];
  for (const e of eventos) {
    const mes = mesAnio(e.hora_citada);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.mes === mes) ultimo.eventos.push(e);
    else grupos.push({ mes, eventos: [e] });
  }
  return (
    <div className="space-y-4">
      {grupos.map((g) => (
        <section key={g.mes}>
          <h3 className="mb-1.5 px-1 text-sm font-bold text-apagado first-letter:uppercase">{g.mes}</h3>
          <Hoja className="overflow-hidden">
            <ul className="divide-y divide-linea">
              {g.eventos.map((e) => (
                <li key={e.id}>
                  {puedeBorrar && e.estado === "cancelado" ? (
                    <DeslizarParaBorrar
                      etiqueta={`Borrar juntada cancelada: ${titulo(e, usuarios)}, ${diaMes(e.hora_citada)}`}
                      alBorrar={borrarCanceladaAccion.bind(null, e.id)}
                    >
                      <FilaEvento evento={e} usuarios={usuarios} ahora={ahora} pasado />
                    </DeslizarParaBorrar>
                  ) : (
                    <FilaEvento evento={e} usuarios={usuarios} ahora={ahora} pasado />
                  )}
                </li>
              ))}
            </ul>
          </Hoja>
        </section>
      ))}
    </div>
  );
}

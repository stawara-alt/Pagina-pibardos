import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Palitos } from "@/components/Palitos";
import { Hoja } from "@/components/ui";
import type { StatsPersona } from "@/lib/calculos/estadisticas";
import type { FilaTabla } from "@/lib/calculos/puntos";
import type { EventoEstadistica } from "@/lib/datos/estadisticas";
import { titulo } from "@/lib/eventos-ui";
import { diaMes, duracion } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";

function Dato({
  etiqueta,
  valor,
  detalle,
  palitos,
  href,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string | null;
  palitos?: number;
  href?: string;
}) {
  const contenido = (
    <>
      <dt className="text-sm text-apagado">{etiqueta}</dt>
      <dd className="mt-0.5">
        <span className="font-display text-3xl leading-none font-extrabold tabular-nums">{valor}</span>
        {palitos !== undefined && palitos > 0 && <Palitos n={palitos} max={15} className="ml-2 align-middle text-tinta" />}
        {detalle && <span className={`block text-sm ${href ? "text-tinta" : "text-apagado"}`}>{detalle}</span>}
      </dd>
    </>
  );
  return <div className="p-3.5">{href ? <Link href={href}>{contenido}</Link> : contenido}</div>;
}

const veces = (n: number) => (n === 1 ? "1 vez" : `${n} veces`);
const sinDatos = "—";

export function PorPersona({
  personas,
  elegido,
  stats,
  fila,
  totalFilas,
  eventos,
  usuarios,
  enlaceA,
}: {
  personas: Usuario[];
  elegido: Usuario | null;
  stats: StatsPersona | null;
  fila: FilaTabla | null;
  totalFilas: number;
  eventos: EventoEstadistica[];
  usuarios: Map<string, Usuario>;
  enlaceA: (userId: string) => string;
}) {
  const peor = stats?.peorTardanza ? eventos.find((e) => e.id === stats.peorTardanza!.eventoId) : null;

  return (
    <>
      <nav aria-label="Elegí a quién ver" className="-mx-4 mb-4 overflow-x-auto px-4">
        <ul className="flex gap-2 pb-1">
          {personas.map((p) => {
            const activo = p.id === elegido?.id;
            return (
              <li key={p.id}>
                <Link
                  href={enlaceA(p.id)}
                  aria-current={activo ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm font-bold whitespace-nowrap ${
                    activo ? "border-tinta bg-tinta text-white" : "border-linea bg-hoja"
                  }`}
                >
                  <Avatar persona={p} tamanio="sm" />
                  {nombreCorto(p)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {!elegido || !stats ? (
        <Hoja className="p-5">
          <p className="font-display text-2xl font-bold">Sin datos</p>
          <p className="mt-1 text-apagado">No participó de ninguna juntada cerrada con estos filtros.</p>
        </Hoja>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-4">
            <Avatar persona={elegido} tamanio="xl" />
            <div>
              <p className="font-display text-4xl leading-none font-extrabold">{nombreCorto(elegido)}</p>
              {fila && (
                <p className="mt-1 text-apagado">
                  Puesto <strong className="text-texto">{fila.posicion}</strong> de {totalFilas} con{" "}
                  <strong className="text-texto">{fila.puntos}</strong> puntos
                </p>
              )}
            </div>
          </div>

          <Hoja>
            <h3 className="border-b border-linea px-3.5 py-2 text-sm font-bold">Asistencia</h3>
            <dl className="grid grid-cols-2 [&>div]:border-linea [&>div:nth-child(odd)]:border-r [&>div:nth-child(n+3)]:border-t">
              <Dato etiqueta="Fue" valor={`${stats.fue}/${stats.invitado}`} detalle={`${stats.asistenciaPct ?? 0}% de asistencia`} />
              <Dato etiqueta="Puso casa" valor={String(stats.casas)} palitos={stats.casas} />
              <Dato etiqueta="Faltazos" valor={String(stats.faltazos)} />
              <Dato etiqueta="Dijo que iba y no fue" valor={String(stats.plantones)} />
              <Dato etiqueta="Se bajó a último momento" valor={String(stats.bajadas)} />
              <Dato etiqueta="No respondió" valor={String(stats.sinResponder)} />
            </dl>
          </Hoja>

          <Hoja className="mt-3">
            <h3 className="border-b border-linea px-3.5 py-2 text-sm font-bold">Llegadas</h3>
            <dl className="grid grid-cols-2 [&>div]:border-linea [&>div:nth-child(odd)]:border-r [&>div:nth-child(n+3)]:border-t">
              <Dato etiqueta="Hora promedio" valor={stats.horaPromedioLlegada ?? sinDatos} detalle={`${stats.conLlegada} con horario`} />
              <Dato etiqueta="Tardanza promedio" valor={stats.tardanzaPromedio === null ? sinDatos : `${stats.tardanzaPromedio}′`} detalle="minutos" />
              <Dato
                etiqueta="Llegó tarde"
                valor={stats.pctTarde === null ? sinDatos : `${stats.pctTarde}%`}
                detalle={stats.conLlegada ? veces(stats.vecesTarde) : null}
              />
              <Dato
                etiqueta="Peor tardanza"
                valor={stats.peorTardanza ? duracion(stats.peorTardanza.minutos) : sinDatos}
                detalle={peor ? `${titulo(peor, usuarios)}, ${diaMes(peor.hora_citada)}` : null}
                href={peor ? `/e/${peor.id}` : undefined}
              />
            </dl>
          </Hoja>

          <Hoja className="mt-3">
            <h3 className="border-b border-linea px-3.5 py-2 text-sm font-bold">Salidas</h3>
            <dl className="grid grid-cols-2 [&>div]:border-linea [&>div:nth-child(odd)]:border-r [&>div:nth-child(n+3)]:border-t">
              <Dato etiqueta="Apagó la luz" valor={String(stats.vecesApagoLaLuz)} palitos={stats.vecesApagoLaLuz} detalle="se quedó hasta el pinche" />
              <Dato etiqueta="Se fue antes" valor={String(stats.vecesSeFueAntes)} />
              <Dato
                etiqueta="Antes del pinche"
                valor={stats.promedioMinAntes === null ? sinDatos : `${stats.promedioMinAntes}′`}
                detalle="minutos en promedio"
              />
              <Dato etiqueta="Horas en juntadas" valor={stats.minutosTotales ? duracion(stats.minutosTotales).replace(/ \d+ min$/, "") : "0 h"} detalle={stats.minutosTotales ? duracion(stats.minutosTotales) : null} />
            </dl>
          </Hoja>
        </>
      )}
    </>
  );
}

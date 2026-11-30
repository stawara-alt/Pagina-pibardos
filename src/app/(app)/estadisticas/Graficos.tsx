import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Hoja } from "@/components/ui";
import type { Celda, EstadoCelda, Mes, StatsPersona } from "@/lib/calculos/estadisticas";
import type { EventoEstadistica } from "@/lib/datos/estadisticas";
import { titulo } from "@/lib/eventos-ui";
import { diaMes } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";

const INICIALES_MES = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const NOMBRES_MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// Colores del mapa de calor (validados para daltonismo; además llevan símbolo o texto)
const CELDA: Record<EstadoCelda, { fondo: string; texto: string; simbolo: string; etiqueta: string }> = {
  anfitrion: { fondo: "#2f55c7", texto: "#ffffff", simbolo: "C", etiqueta: "Puso casa" },
  fue: { fondo: "#16a06a", texto: "#ffffff", simbolo: "", etiqueta: "Fue a tiempo (o sin horario)" },
  tarde: { fondo: "#e8a317", texto: "#161b2e", simbolo: "", etiqueta: "Fue y llegó tarde" },
  planton: { fondo: "#a3243a", texto: "#ffffff", simbolo: "×", etiqueta: "Dijo que iba y no fue" },
  falto: { fondo: "#e3e7ef", texto: "#5b6478", simbolo: "", etiqueta: "No fue" },
};

function Seccion({ titulo, bajada, children }: { titulo: string; bajada: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h3 className="font-display text-2xl leading-tight font-bold">{titulo}</h3>
      <p className="mb-3 text-sm text-apagado">{bajada}</p>
      {children}
    </section>
  );
}

export function Graficos({
  stats,
  meses,
  mapa,
  eventos,
  usuarios,
  tolerancia,
}: {
  stats: StatsPersona[];
  meses: Mes[];
  mapa: { eventoIds: string[]; filas: Map<string, Celda[]> };
  eventos: EventoEstadistica[];
  usuarios: Map<string, Usuario>;
  tolerancia: number;
}) {
  return (
    <>
      <Seccion titulo="Tardanza promedio" bajada="Minutos tarde en promedio, en las juntadas con horario de llegada.">
        <BarrasTardanza stats={stats} usuarios={usuarios} tolerancia={tolerancia} />
      </Seccion>
      <Seccion titulo="Asistencia por mes" bajada="Porcentaje de invitados que fueron. Abajo, cuántas juntadas hubo.">
        <ColumnasMes meses={meses} />
      </Seccion>
      <Seccion titulo="Quién fue a cada juntada" bajada="Una fila por persona y una columna por juntada, de la más vieja a la más nueva.">
        <MapaCalor mapa={mapa} eventos={eventos} usuarios={usuarios} />
      </Seccion>
    </>
  );
}

function BarrasTardanza({ stats, usuarios, tolerancia }: { stats: StatsPersona[]; usuarios: Map<string, Usuario>; tolerancia: number }) {
  const datos = stats
    .filter((s) => s.tardanzaPromedio !== null)
    .sort((a, b) => b.tardanzaPromedio! - a.tardanzaPromedio!);
  if (datos.length === 0) return <p className="text-apagado">Todavía no hay llegadas registradas.</p>;
  const max = Math.max(tolerancia * 2, ...datos.map((d) => d.tardanzaPromedio!));
  const posTol = (tolerancia / max) * 100;

  return (
    <Hoja className="px-3 py-3">
      <ul className="space-y-2">
        {datos.map((s) => {
          const u = usuarios.get(s.userId);
          const v = s.tardanzaPromedio!;
          return (
            <li key={s.userId} className="grid grid-cols-[5.5rem_1fr_2.75rem] items-center gap-2" title={`${u ? nombreCorto(u) : ""}: ${v} min de promedio`}>
              <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                {u && <Avatar persona={u} tamanio="sm" />}
                <span className="truncate">{u ? nombreCorto(u) : "?"}</span>
              </span>
              <span className="relative h-5">
                <span className="absolute inset-y-0 w-px bg-apagado/40" style={{ left: `${posTol}%` }} aria-hidden />
                <span className="absolute top-[3px] left-0 h-3.5 rounded-r bg-tinta" style={{ width: `${Math.max((v / max) * 100, 1.5)}%` }} />
              </span>
              <span className="text-right text-sm font-bold tabular-nums">{v}′</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-apagado">La línea finita marca la tolerancia ({tolerancia} min).</p>
    </Hoja>
  );
}

function ColumnasMes({ meses }: { meses: Mes[] }) {
  const ALTO = 112;
  if (meses.every((m) => m.juntadas === 0)) return <p className="text-apagado">Todavía no hay juntadas cerradas.</p>;
  return (
    <Hoja className="px-2 pt-3 pb-2">
      <div className="grid grid-cols-12 items-end gap-0.5" style={{ height: ALTO + 22 }}>
        {meses.map((m) => (
          <div
            key={m.mes}
            className="flex h-full flex-col items-center justify-end"
            title={m.asistenciaPct === null ? `${NOMBRES_MES[m.mes - 1]}: sin juntadas` : `${NOMBRES_MES[m.mes - 1]}: ${m.asistenciaPct}% de asistencia en ${m.juntadas} juntadas`}
          >
            {m.asistenciaPct !== null && (
              <>
                <span className="mb-0.5 text-[0.65rem] font-bold tabular-nums">{m.asistenciaPct}</span>
                <span className="w-4 rounded-t bg-tinta" style={{ height: Math.max((m.asistenciaPct / 100) * ALTO, 2) }} />
              </>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-12 gap-0.5 border-t border-linea pt-1 text-center text-xs">
        {meses.map((m) => (
          <span key={m.mes} className="font-semibold text-apagado">
            {INICIALES_MES[m.mes - 1]}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-12 gap-0.5 text-center text-[0.65rem] text-apagado tabular-nums" aria-label="Juntadas por mes">
        {meses.map((m) => (
          <span key={m.mes}>{m.juntadas || ""}</span>
        ))}
      </div>
    </Hoja>
  );
}

function MapaCalor({
  mapa,
  eventos,
  usuarios,
}: {
  mapa: { eventoIds: string[]; filas: Map<string, Celda[]> };
  eventos: EventoEstadistica[];
  usuarios: Map<string, Usuario>;
}) {
  if (mapa.eventoIds.length === 0) return <p className="text-apagado">Todavía no hay juntadas cerradas.</p>;
  const porId = new Map(eventos.map((e) => [e.id, e]));
  const filas = [...mapa.filas.entries()].sort((a, b) => {
    const ua = usuarios.get(a[0]);
    const ub = usuarios.get(b[0]);
    return (ua ? nombreCorto(ua) : "").localeCompare(ub ? nombreCorto(ub) : "");
  });

  return (
    <>
      <Hoja className="overflow-x-auto">
        <table className="border-separate border-spacing-[2px] p-2 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-hoja" />
              {mapa.eventoIds.map((id) => {
                const e = porId.get(id)!;
                return (
                  <th key={id} scope="col" className="h-11 align-bottom font-semibold text-apagado">
                    <Link
                      href={`/e/${id}`}
                      title={`${titulo(e, usuarios)}, ${diaMes(e.hora_citada)}`}
                      className="inline-block rotate-180 tabular-nums [writing-mode:vertical-rl]"
                    >
                      {diaMes(e.hora_citada)}
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filas.map(([userId, celdas]) => {
              const u = usuarios.get(userId);
              const nombre = u ? nombreCorto(u) : "?";
              return (
                <tr key={userId}>
                  <th scope="row" className="sticky left-0 z-10 bg-hoja pr-2 text-left font-semibold whitespace-nowrap">
                    {nombre}
                  </th>
                  {celdas.map((c, j) => {
                    const e = porId.get(mapa.eventoIds[j])!;
                    if (!c) {
                      return (
                        <td key={j} className="size-[22px] rounded-[4px] border border-linea" title={`${nombre}, ${diaMes(e.hora_citada)}: no estaba invitado`} />
                      );
                    }
                    const estilo = CELDA[c.estado];
                    const detalle =
                      c.estado === "tarde" && c.tardanzaMin !== null ? `llegó ${c.tardanzaMin} min tarde` : estilo.etiqueta.toLowerCase();
                    return (
                      <td
                        key={j}
                        className="size-[22px] rounded-[4px] text-center leading-none font-bold"
                        style={{ backgroundColor: estilo.fondo, color: estilo.texto }}
                        title={`${nombre}, ${titulo(e, usuarios)} (${diaMes(e.hora_citada)}): ${detalle}`}
                      >
                        {estilo.simbolo}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Hoja>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs" aria-label="Referencias">
        {(Object.keys(CELDA) as EstadoCelda[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <span
              className="inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] text-[0.6rem] font-bold"
              style={{ backgroundColor: CELDA[k].fondo, color: CELDA[k].texto }}
            >
              {CELDA[k].simbolo}
            </span>
            {CELDA[k].etiqueta}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className="inline-block size-4 shrink-0 rounded-[4px] border border-linea" />
          No estaba invitado
        </li>
      </ul>
    </>
  );
}

// Cómo fue una salida: la previa y el boliche, cada uno con sus horarios, y el rato de cada uno en cada parte.

import { Faltaron } from "./Faltaron";
import { Hoja } from "./ui";
import type { Asistencia, EventoDetalle } from "@/lib/datos/eventos";
import { horaDeReferencia, horariosSalida, partesDe, tienePrevia, tramosDe, type Tramo } from "@/lib/salida";
import { duracion, hora, minutosEntre } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";

type Fila = {
  u: Usuario;
  previa: Tramo | null;
  boliche: Tramo | null;
  tarde: number | null;
  anfitrion: boolean;
  editado: boolean;
};

const PREVIA = "bg-tinta/35";
const BOLICHE = "bg-tinta";

export function LineaDeTiempoSalida({
  evento,
  usuarios,
  tolerancia,
}: {
  evento: EventoDetalle;
  usuarios: Map<string, Usuario>;
  tolerancia: number;
}) {
  const conPrevia = tienePrevia(evento);
  const anfitrion = evento.anfitrion_id ? usuarios.get(evento.anfitrion_id) : undefined;
  const asistio = new Map<string, Asistencia>(evento.asistencias.map((a) => [a.user_id, a]));
  const fueron = new Set([...asistio.keys(), ...(evento.anfitrion_id ? [evento.anfitrion_id] : [])]);
  const invitados = evento.invitaciones.map((i) => i.user_id);
  const faltaron = invitados
    .filter((id) => !fueron.has(id))
    .map((id) => usuarios.get(id))
    .filter((u): u is Usuario => !!u);
  const rsvp = new Map(evento.invitaciones.map((i) => [i.user_id, i.rsvp]));
  const pinche = evento.hora_pinche;
  const horarios = horariosSalida(evento, evento.asistencias);

  // Quiénes fueron a cada parte
  let enPrevia = 0;
  let enBoliche = 0;
  for (const id of fueron) {
    const a = asistio.get(id);
    const partes = a ? partesDe(evento, a) : { previa: true, boliche: false };
    if (partes.previa || id === evento.anfitrion_id) enPrevia++;
    if (a && partes.boliche) enBoliche++;
  }

  const filas: Fila[] = [];
  if (evento.usa_qr) {
    for (const id of fueron) {
      const u = usuarios.get(id);
      if (!u) continue;
      const esAnfitrion = id === evento.anfitrion_id;
      const a = asistio.get(id) ?? { llegada: evento.hora_citada, salida: null, previa: true, boliche: false };
      if (!a.llegada && !esAnfitrion) continue;
      const tramos = tramosDe(evento, a, esAnfitrion);
      if (!tramos.previa && !tramos.boliche) continue;
      const partes = partesDe(evento, a);
      filas.push({
        u,
        ...tramos,
        tarde: esAnfitrion || !a.llegada ? null : Math.max(0, minutosEntre(horaDeReferencia(evento, partes.previa), a.llegada)),
        anfitrion: esAnfitrion,
        editado: "editado_manual" in a && !!a.editado_manual,
      });
    }
    const empieza = (f: Fila) => (f.previa ?? f.boliche)!.desde.getTime();
    filas.sort((x, y) => (x.anfitrion ? -1 : y.anfitrion ? 1 : empieza(x) - empieza(y)));
  }

  const tramos = filas.flatMap((f) => [f.previa, f.boliche]).filter((t): t is Tramo => !!t);
  const inicio = Math.min(evento.hora_citada.getTime(), ...tramos.map((t) => t.desde.getTime()));
  const fin = Math.max(pinche?.getTime() ?? 0, ...tramos.map((t) => (t.hasta ?? t.desde).getTime()));
  const rango = Math.max(fin - inicio, 60_000);
  const pos = (t: number) => ((t - inicio) / rango) * 100;
  const horas: number[] = [];
  const primera = new Date(inicio);
  primera.setUTCMinutes(0, 0, 0);
  for (let t = primera.getTime() + 3600_000; t < fin; t += 3600_000) horas.push(t);

  const total = new Set([...invitados, ...fueron]).size;

  return (
    <section className="mt-6">
      <h2 className="mb-2 font-display text-2xl font-bold">Cómo fue</h2>
      <dl className={`mb-2 grid gap-2 ${conPrevia ? "grid-cols-2" : "grid-cols-1"}`}>
        {conPrevia && (
          <Parte
            titulo={anfitrion ? `Previa en lo de ${nombreCorto(anfitrion)}` : "Previa"}
            color={PREVIA}
            tramo={horarios.previa}
            fueron={enPrevia}
          />
        )}
        <Parte
          titulo={evento.lugar ? `Boliche: ${evento.lugar}` : "Boliche"}
          color={BOLICHE}
          tramo={horarios.boliche}
          fueron={enBoliche}
        />
      </dl>
      <p className="mb-3 text-sm text-apagado">
        Fueron {fueron.size} de {total}
        {pinche
          ? `, de las ${hora(evento.hora_citada)} a las ${hora(pinche)} (${duracion(minutosEntre(evento.hora_citada, pinche))})`
          : ""}
        .
      </p>

      {filas.length > 0 && (
        <Hoja className="px-3 pt-2 pb-3">
          <div className="relative ml-[5.5rem] h-5 text-[0.65rem] text-apagado" aria-hidden>
            {horas.map((t) => (
              <span key={t} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${pos(t)}%` }}>
                {hora(new Date(t)).slice(0, 2)}
              </span>
            ))}
          </div>
          <ul className="relative space-y-1.5">
            <li aria-hidden className="pointer-events-none absolute inset-y-0 right-0 left-[5.5rem]">
              {horas.map((t) => (
                <span key={t} className="absolute inset-y-0 w-px bg-linea" style={{ left: `${pos(t)}%` }} />
              ))}
              <span className="absolute inset-y-0 w-px bg-texto/50" style={{ left: `${pos(evento.hora_citada.getTime())}%` }} />
              {horarios.boliche && conPrevia && (
                <span
                  className="absolute inset-y-0 border-l border-dashed border-texto/50"
                  style={{ left: `${pos(horarios.boliche.desde.getTime())}%` }}
                />
              )}
              {pinche && <span className="absolute inset-y-0 w-px bg-texto/50" style={{ left: `${pos(pinche.getTime())}%` }} />}
            </li>
            {filas.map((f) => {
              const tarde = f.tarde !== null && f.tarde > tolerancia;
              const desde = (f.previa ?? f.boliche)!.desde;
              const hasta = f.boliche?.hasta ?? f.previa?.hasta ?? null;
              const detalle = [
                f.previa && `previa ${hora(f.previa.desde)}${f.previa.hasta ? `–${hora(f.previa.hasta)}` : ""}`,
                f.boliche && `boliche ${hora(f.boliche.desde)}${f.boliche.hasta ? `–${hora(f.boliche.hasta)}` : ""}`,
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <li
                  key={f.u.id}
                  className="relative grid grid-cols-[5.5rem_1fr] items-center"
                  title={`${nombreCorto(f.u)}: ${detalle}`}
                >
                  <span className="min-w-0 pr-2 leading-tight">
                    <span className="block truncate text-sm font-bold">
                      {nombreCorto(f.u)}
                      {f.editado && <span title="Horario corregido a mano"> ✏️</span>}
                    </span>
                    <span className="block text-[0.7rem] text-apagado tabular-nums">
                      {f.anfitrion
                        ? `hizo la previa${f.boliche?.hasta ? `, se fue ${hora(f.boliche.hasta)}` : ""}`
                        : `${hora(desde)}${hasta ? `–${hora(hasta)}` : ""}`}
                      {!f.previa && f.boliche && !f.anfitrion && <span> directo</span>}
                      {tarde && <strong className="text-texto"> +{f.tarde}′</strong>}
                    </span>
                  </span>
                  <span className="relative h-6">
                    {f.previa && <Barra tramo={f.previa} color={PREVIA} pos={pos} />}
                    {f.boliche && <Barra tramo={f.boliche} color={BOLICHE} pos={pos} />}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 ml-[5.5rem] flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.7rem] text-apagado">
            {conPrevia && (
              <span className="flex items-center gap-1">
                <span className={`inline-block size-2.5 rounded-sm ${PREVIA}`} /> previa
              </span>
            )}
            <span className="flex items-center gap-1">
              <span className={`inline-block size-2.5 rounded-sm ${BOLICHE}`} /> boliche
            </span>
            <span>
              {conPrevia ? "La línea punteada: cuando entraron al boliche." : `Arrancó a las ${hora(evento.hora_citada)}.`}
            </span>
          </p>
        </Hoja>
      )}

      <Faltaron faltaron={faltaron} rsvp={rsvp} />
    </section>
  );
}

function Parte({ titulo, color, tramo, fueron }: { titulo: string; color: string; tramo: Tramo | null; fueron: number }) {
  return (
    <div className="min-w-0 rounded-xl bg-hoja p-3">
      <dt className="flex items-center gap-1.5 text-xs text-apagado">
        <span className={`inline-block size-2.5 shrink-0 rounded-sm ${color}`} />
        <span className="truncate">{titulo}</span>
      </dt>
      <dd className="mt-1 font-display text-2xl leading-none font-extrabold tabular-nums">
        {tramo ? `${hora(tramo.desde)}–${tramo.hasta ? hora(tramo.hasta) : "…"}` : "—"}
      </dd>
      <dd className="mt-1 text-xs text-apagado">
        {tramo?.hasta ? `${duracion(minutosEntre(tramo.desde, tramo.hasta))}, ` : ""}
        {fueron === 1 ? "fue 1" : `fueron ${fueron}`}
      </dd>
    </div>
  );
}

function Barra({ tramo, color, pos }: { tramo: Tramo; color: string; pos: (t: number) => number }) {
  const izq = pos(tramo.desde.getTime());
  const der = tramo.hasta ? pos(tramo.hasta.getTime()) : izq;
  return (
    <span className={`absolute top-1 h-4 rounded ${color}`} style={{ left: `${izq}%`, width: `${Math.max(der - izq, 1.5)}%` }} />
  );
}

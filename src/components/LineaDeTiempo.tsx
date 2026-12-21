// Cómo fue una juntada: duración, línea de tiempo de llegadas y salidas, y quién faltó.

import { horaDeReferencia } from "@/lib/asistencia";
import { Avatar } from "./Avatar";
import { Hoja } from "./ui";
import type { Asistencia, EventoDetalle } from "@/lib/datos/eventos";
import { duracion, hora, minutosEntre } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";

type Fila = { u: Usuario; desde: Date; hasta: Date | null; tarde: number | null; anfitrion: boolean; editado: boolean };

export function LineaDeTiempo({
  evento,
  usuarios,
  tolerancia,
}: {
  evento: EventoDetalle;
  usuarios: Map<string, Usuario>;
  tolerancia: number;
}) {
  const asistio = new Map<string, Asistencia>(evento.asistencias.map((a) => [a.user_id, a]));
  const anfitrion = evento.anfitrion_id ? usuarios.get(evento.anfitrion_id) : undefined;
  const fueron = new Set([...asistio.keys(), ...(evento.anfitrion_id ? [evento.anfitrion_id] : [])]);
  const invitados = evento.invitaciones.map((i) => i.user_id);
  const faltaron = invitados
    .filter((id) => !fueron.has(id))
    .map((id) => usuarios.get(id))
    .filter((u): u is Usuario => !!u);
  const rsvp = new Map(evento.invitaciones.map((i) => [i.user_id, i.rsvp]));
  const pinche = evento.hora_pinche;

  // Filas con horario (solo si el evento usó QR)
  const filas: Fila[] = [];
  if (evento.usa_qr) {
    if (anfitrion) {
      // En una salida, el de la previa también se va del boliche: su barra termina cuando se fue
      const suya = evento.tipo === "salida" ? asistio.get(anfitrion.id) : undefined;
      const hasta = suya?.salida ?? pinche;
      filas.push({
        u: anfitrion,
        desde: evento.hora_citada,
        hasta,
        tarde: null,
        anfitrion: true,
        editado: !!suya?.editado_manual,
      });
    }
    for (const a of evento.asistencias) {
      const u = usuarios.get(a.user_id);
      if (!u || !a.llegada || a.user_id === evento.anfitrion_id) continue;
      const salida = a.salida ?? (a.salida_automatica ? pinche : null);
      filas.push({
        u,
        desde: a.llegada,
        hasta: salida,
        tarde: Math.max(0, minutosEntre(horaDeReferencia(evento, a.llegada), a.llegada)),
        anfitrion: false,
        editado: a.editado_manual,
      });
    }
    filas.sort((x, y) => x.desde.getTime() - y.desde.getTime());
  }

  const inicio = Math.min(evento.hora_citada.getTime(), ...filas.map((f) => f.desde.getTime()));
  const fin = Math.max(pinche?.getTime() ?? 0, ...filas.map((f) => (f.hasta ?? f.desde).getTime()));
  const rango = Math.max(fin - inicio, 60_000);
  const pos = (t: number) => ((t - inicio) / rango) * 100;

  // Marcas de cada hora en punto
  const horas: number[] = [];
  const primera = new Date(inicio);
  primera.setUTCMinutes(0, 0, 0);
  for (let t = primera.getTime() + 3600_000; t < fin; t += 3600_000) horas.push(t);

  return (
    <section className="mt-6">
      <h2 className="mb-2 font-display text-2xl font-bold">Cómo fue</h2>
      <dl className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-hoja p-3">
          <dt className="text-xs text-apagado">Fueron</dt>
          <dd className="font-display text-3xl leading-none font-extrabold">
            {fueron.size}
            <span className="text-lg text-apagado">/{new Set([...invitados, ...fueron]).size}</span>
          </dd>
        </div>
        <div className="col-span-2 rounded-xl bg-hoja p-3">
          <dt className="text-xs text-apagado">{pinche ? "Duró" : "Duración"}</dt>
          <dd className="font-display text-3xl leading-none font-extrabold">
            {pinche ? duracion(minutosEntre(evento.hora_citada, pinche)) : "—"}
          </dd>
          {pinche && (
            <dd className="text-xs text-apagado">
              de las {hora(evento.hora_citada)} a las {hora(pinche)}
            </dd>
          )}
        </div>
      </dl>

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
            {/* Líneas de la hora citada y del pinche */}
            <li aria-hidden className="pointer-events-none absolute inset-y-0 right-0 left-[5.5rem]">
              <span className="absolute inset-y-0 w-px bg-texto/50" style={{ left: `${pos(evento.hora_citada.getTime())}%` }} />
              {pinche && <span className="absolute inset-y-0 w-px bg-texto/50" style={{ left: `${pos(pinche.getTime())}%` }} />}
              {horas.map((t) => (
                <span key={t} className="absolute inset-y-0 w-px bg-linea" style={{ left: `${pos(t)}%` }} />
              ))}
            </li>
            {filas.map((f) => {
              const izq = pos(f.desde.getTime());
              const der = f.hasta ? pos(f.hasta.getTime()) : izq;
              const tarde = f.tarde !== null && f.tarde > tolerancia;
              return (
                <li
                  key={f.u.id}
                  className="relative grid grid-cols-[5.5rem_1fr] items-center"
                  title={`${nombreCorto(f.u)}: ${hora(f.desde)}${f.hasta ? ` a ${hora(f.hasta)}` : ""}`}
                >
                  <span className="min-w-0 pr-2 leading-tight">
                    <span className="block truncate text-sm font-bold">
                      {nombreCorto(f.u)}
                      {f.editado && <span title="Horario corregido a mano"> ✏️</span>}
                    </span>
                    <span className="block text-[0.7rem] text-apagado tabular-nums">
                      {f.anfitrion
                        ? evento.tipo === "salida"
                          ? `previa${f.hasta ? `, se fue ${hora(f.hasta)}` : ""}`
                          : "pone casa"
                        : `${hora(f.desde)}${f.hasta ? `–${hora(f.hasta)}` : ""}`}
                      {tarde && <strong className="text-texto"> +{f.tarde}′</strong>}
                    </span>
                  </span>
                  <span className="relative h-6">
                    <span
                      className={`absolute top-1 h-4 rounded ${f.anfitrion ? "bg-tinta/35" : "bg-tinta"}`}
                      style={{ left: `${izq}%`, width: `${Math.max(der - izq, 1.5)}%` }}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 ml-[5.5rem] text-[0.7rem] text-apagado">
            {evento.tipo === "salida"
              ? `Las dos líneas oscuras: la previa (${hora(evento.hora_citada)})${pinche ? ` y cuando se fue el último (${hora(pinche)})` : ""}.`
              : `Las dos líneas oscuras: hora citada (${hora(evento.hora_citada)})${pinche ? ` y pinche (${hora(pinche)})` : ""}.`}
          </p>
        </Hoja>
      )}

      {faltaron.length > 0 && (
        <div className="mt-3">
          <h3 className="mb-1.5 text-sm font-bold">Faltaron</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {faltaron.map((u) => (
              <li key={u.id} className="flex items-center gap-1.5">
                <Avatar persona={u} tamanio="sm" />
                <span className="font-semibold">{nombreCorto(u)}</span>
                {rsvp.get(u.id) === "voy" && <span className="text-xs font-bold text-novoy">dijo que iba</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

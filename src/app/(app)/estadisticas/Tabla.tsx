import { Avatar } from "@/components/Avatar";
import { Hoja } from "@/components/ui";
import { CONCEPTOS, type FilaTabla, type TablaGeneral } from "@/lib/calculos/puntos";
import type { EventoEstadistica } from "@/lib/datos/estadisticas";
import { titulo } from "@/lib/eventos-ui";
import { diaCorto } from "@/lib/time";
import { nombreCorto, type Configuracion, type Usuario } from "@/lib/tipos";

export const firmado = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

export function Tabla({
  tabla,
  eventos,
  usuarios,
  config,
  yoId,
}: {
  tabla: TablaGeneral;
  eventos: EventoEstadistica[];
  usuarios: Map<string, Usuario>;
  config: Configuracion;
  yoId: string;
}) {
  const ultimo = eventos.find((e) => e.id === tabla.ultimoEventoId);
  const PUNTOS = config.puntos;
  return (
    <>
      <p className="mb-3 text-sm text-apagado">
        {eventos.length} {eventos.length === 1 ? "juntada" : "juntadas"}.
        {ultimo && (
          <>
            {" "}
            Las flechas muestran cómo cambió todo con la última: {titulo(ultimo, usuarios)}, {diaCorto(ultimo.hora_citada)}.
          </>
        )}
      </p>
      <Hoja className="overflow-hidden">
        <div
          aria-hidden
          className="grid grid-cols-[2rem_1fr_3.25rem_3.5rem] items-center gap-2 border-b border-linea px-3 py-2 text-xs font-bold text-apagado"
        >
          <span className="text-center">#</span>
          <span>Persona</span>
          <span className="text-center">Fue</span>
          <span className="text-right">Pts</span>
        </div>
        <ol className="divide-y divide-linea">
          {tabla.filas.map((f) => (
            <FilaPosicion key={f.userId} fila={f} persona={usuarios.get(f.userId)} esYo={f.userId === yoId} />
          ))}
        </ol>
      </Hoja>

      <details className="group mt-6">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-tinta">
          Cómo se calculan los puntos
          <span className="transition-transform group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <Hoja className="mt-1 p-4 text-sm">
          <p className="mb-3 text-apagado">
            Cuentan solo las juntadas cerradas. Las canceladas no suman ni restan. Puntual es llegar hasta {config.tolerancia_min}{" "}
            min tarde; irse antes es irse más de {config.umbral_salida_min} min antes del pinche (se cambian en Admin).
          </p>
          {config.puntos_propios && <p className="mb-3 font-semibold">Estos puntos los eligió el grupo (se cambian en Admin).</p>}
          <ul className="space-y-1.5">
            <ReglaPuntos texto="Ir a un cumpleaños (o festejar el tuyo)" pts={PUNTOS.asistenciaEspecial} />
            <ReglaPuntos texto="Ir a un viaje o escapada" pts={PUNTOS.asistenciaEspecial} />
            <ReglaPuntos texto="Ir a cualquier otra juntada" pts={PUNTOS.asistencia} />
            <ReglaPuntos texto="Decir que vas y cumplir" pts={PUNTOS.cumplio} />
            <ReglaPuntos texto="Poner casa (además de ir)" pts={PUNTOS.casa} />
            <ReglaPuntos texto="Organizar una cena o evento y ir" pts={PUNTOS.organizo} />
            <ReglaPuntos texto="Llegar puntual" pts={PUNTOS.puntual} />
            <ReglaPuntos
              texto={`Llegar tarde, cada 15 min pasada la tolerancia (máx. ${firmado(PUNTOS.topeTarde)})`}
              pts={PUNTOS.tardePorBloque}
            />
            <ReglaPuntos texto="Quedarse hasta que pincha" pts={PUNTOS.apagoLaLuz} />
            <ReglaPuntos texto="Irse antes" pts={PUNTOS.seFueAntes} />
            <ReglaPuntos texto="No responder" pts={PUNTOS.sinResponder} />
            <ReglaPuntos texto="Bajarse a último momento" pts={PUNTOS.bajada} />
            <ReglaPuntos texto="Decir que iba y no ir" pts={PUNTOS.planton} />
          </ul>
          <h3 className="mt-4 mb-1.5 font-bold">Salidas 🪩</h3>
          <ul className="space-y-1.5">
            <ReglaPuntos texto="Ir a la previa" pts={PUNTOS.salidaPrevia} />
            <ReglaPuntos texto="Ir al boliche" pts={PUNTOS.salidaBoliche} />
            <ReglaPuntos texto="Hacer las dos (además de cada una)" pts={PUNTOS.salidaLasDos} />
            <ReglaPuntos texto="Poner casa para la previa" pts={PUNTOS.salidaCasa} />
            <ReglaPuntos texto="Organizar la salida y ir" pts={PUNTOS.salidaOrganizo} />
            <ReglaPuntos texto="Cerrar el boliche" pts={PUNTOS.salidaCerro} />
          </ul>
          <p className="mt-2 text-apagado">
            En las salidas esto va en vez de lo de ir, poner casa, organizar y quedarse hasta el final. Lo demás cuenta igual. El
            que va directo al boliche se mide contra la hora del boliche.
          </p>
          <p className="mt-3 text-apagado">
            El anfitrión no suma por puntualidad ni por quedarse: está en su casa. Decir que no e ir igual no suma extra: vale más
            avisar bien. Un viaje es un evento especial que diga “viaje” o “escapada” en de qué se trata. Si un viaje es además un
            cumpleaños, suma {PUNTOS.asistenciaEspecial} (no {PUNTOS.asistenciaEspecial * 2}). En eventos sin QR cuenta si fuiste
            y cómo respondiste. Empate: gana el que fue a más juntadas.
          </p>
        </Hoja>
      </details>
    </>
  );
}

function ReglaPuntos({ texto, pts }: { texto: string; pts: number }) {
  return (
    <li className="flex justify-between gap-3">
      <span>{texto}</span>
      <span className={`shrink-0 font-bold tabular-nums ${pts > 0 ? "text-voy" : "text-novoy"}`}>{firmado(pts)}</span>
    </li>
  );
}

function Movimiento({ cambio }: { cambio: number | null }) {
  if (cambio === null) return null;
  if (cambio > 0)
    return (
      <span className="text-[0.7rem] font-bold text-voy" aria-label={`subió ${cambio}`}>
        ▲{cambio}
      </span>
    );
  if (cambio < 0)
    return (
      <span className="text-[0.7rem] font-bold text-novoy" aria-label={`bajó ${-cambio}`}>
        ▼{-cambio}
      </span>
    );
  return (
    <span className="text-[0.7rem] font-bold text-apagado/60" aria-label="se mantiene">
      =
    </span>
  );
}

function FilaPosicion({ fila: f, persona, esYo }: { fila: FilaTabla; persona?: Usuario; esYo: boolean }) {
  const nombre = persona ? nombreCorto(persona) : "Alguien";
  const asistencia = f.invitado ? Math.round((f.fue / f.invitado) * 100) : 0;
  return (
    <li>
      <details className="group">
        <summary
          className={`grid cursor-pointer list-none grid-cols-[2rem_1fr_3.25rem_3.5rem] items-center gap-2 px-3 py-2.5 ${
            esYo ? "bg-tinta-50" : ""
          }`}
        >
          <span className="flex flex-col items-center leading-none">
            <span className={`font-display text-2xl font-extrabold ${f.posicion === 1 ? "text-tinta" : ""}`}>{f.posicion}</span>
            <Movimiento cambio={f.cambio} />
          </span>
          <span className="flex min-w-0 items-center gap-2.5">
            {persona && <Avatar persona={persona} tamanio="sm" />}
            <span className="truncate font-bold">{nombre}</span>
          </span>
          <span className="text-center text-sm text-apagado tabular-nums">
            {f.fue}/{f.invitado}
          </span>
          <span className="text-right font-display text-2xl font-extrabold tabular-nums">{f.puntos}</span>
        </summary>

        <div className="border-t border-dashed border-linea bg-papel/50 px-4 py-3 text-sm">
          <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-apagado">
            <span>
              Asistencia <strong className="text-texto">{asistencia}%</strong>
            </span>
            {f.tardanzaPromedio !== null && (
              <span>
                Tardanza promedio <strong className="text-texto">{f.tardanzaPromedio} min</strong>
              </span>
            )}
            {f.ultima !== null && (
              <span>
                Última juntada <strong className={f.ultima >= 0 ? "text-voy" : "text-novoy"}>{firmado(f.ultima)}</strong>
              </span>
            )}
          </div>
          <ul className="space-y-1">
            {CONCEPTOS.filter((c) => f.conceptos[c.clave].veces > 0).map((c) => {
              const { veces, puntos } = f.conceptos[c.clave];
              return (
                <li key={c.clave} className="flex items-center justify-between gap-3">
                  <span>
                    {c.texto} <span className="text-apagado">×{veces}</span>
                  </span>
                  <span className={`font-bold tabular-nums ${puntos >= 0 ? "text-voy" : "text-novoy"}`}>{firmado(puntos)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </details>
    </li>
  );
}

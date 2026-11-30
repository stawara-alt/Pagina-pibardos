import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { Cargando, Hoja, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { CONCEPTOS, PUNTOS, tablaGeneral, type FilaTabla } from "@/lib/calculos/puntos";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { eventosParaCalculo } from "@/lib/datos/estadisticas";
import { aniosConEventos } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { anio as anioDe, diaCorto, rangoAnio } from "@/lib/time";
import { nombreCorto, type TipoEvento, type Usuario } from "@/lib/tipos";

export const metadata: Metadata = { title: "Tabla general" };

type Props = { searchParams: Promise<{ anio?: string; tipo?: string }> };

const TIPOS: { valor: TipoEvento | null; texto: string }[] = [
  { valor: null, texto: "Todo" },
  { valor: "casa", texto: "En casa" },
  { valor: "cena", texto: "Cenas" },
  { valor: "especial", texto: "Especiales" },
];

export default function PaginaTabla({ searchParams }: Props) {
  return (
    <>
      <Titulo>Tabla general</Titulo>
      <Suspense fallback={<Cargando lineas={5} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function href(anio: number, anioActual: number, tipo: TipoEvento | null) {
  const p = new URLSearchParams();
  if (anio !== anioActual) p.set("anio", String(anio));
  if (tipo) p.set("tipo", tipo);
  const q = p.toString();
  return q ? `/estadisticas?${q}` : "/estadisticas";
}

function Chip({ href, activo, children }: { href: string; activo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-bold ${
        activo ? "bg-tinta text-white" : "border border-linea bg-hoja text-apagado hover:text-tinta"
      }`}
    >
      {children}
    </Link>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const params = await searchParams;
  const anioActual = anioDe(new Date());
  const anio = Number(params.anio) || anioActual;
  const tipo = TIPOS.find((t) => t.valor === params.tipo)?.valor ?? null;
  const { desde, hasta } = rangoAnio(anio);

  const [eventos, usuarios, config, anios] = await Promise.all([
    eventosParaCalculo(desde, hasta, tipo),
    listarUsuarios({ incluirInactivos: true }),
    obtenerConfiguracion(),
    aniosConEventos(),
  ]);
  const mapa = mapaUsuarios(usuarios);
  const { filas, ultimoEventoId } = tablaGeneral(eventos, config);
  const ultimo = eventos.find((e) => e.id === ultimoEventoId);
  const opcionesAnio = [...new Set([anioActual, ...anios])].sort((a, b) => b - a);

  return (
    <>
      <nav aria-label="Filtros" className="-mt-1 mb-4 space-y-2">
        {opcionesAnio.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {opcionesAnio.map((a) => (
              <Chip key={a} href={href(a, anioActual, tipo)} activo={a === anio}>
                {a}
              </Chip>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {TIPOS.map((t) => (
            <Chip key={t.texto} href={href(anio, anioActual, t.valor)} activo={t.valor === tipo}>
              {t.texto}
            </Chip>
          ))}
        </div>
      </nav>

      {filas.length === 0 ? (
        <Hoja className="p-5">
          <p className="font-display text-2xl font-bold">Todavía no hay tantos anotados</p>
          <p className="mt-1 text-apagado">
            La tabla se arma sola cada vez que una juntada se cierra (pincha). No hay ninguna cerrada en {anio}
            {tipo ? " de este tipo" : ""}.
          </p>
        </Hoja>
      ) : (
        <>
          <p className="mb-3 text-sm text-apagado">
            {eventos.length} {eventos.length === 1 ? "juntada" : "juntadas"}.
            {ultimo && (
              <>
                {" "}
                Las flechas muestran cómo cambió todo con la última: {titulo(ultimo, mapa)}, {diaCorto(ultimo.hora_citada)}.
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
              {filas.map((f) => (
                <FilaPosicion key={f.userId} fila={f} persona={mapa.get(f.userId)} esYo={f.userId === yo.id} />
              ))}
            </ol>
          </Hoja>
        </>
      )}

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
          <ul className="space-y-1.5">
            <ReglaPuntos texto="Ir a la juntada" pts={PUNTOS.asistencia} />
            <ReglaPuntos texto="Decir que vas y cumplir" pts={PUNTOS.cumplio} />
            <ReglaPuntos texto="Poner casa (además de ir)" pts={PUNTOS.casa} />
            <ReglaPuntos texto="Organizar una cena o salida y ir" pts={PUNTOS.organizo} />
            <ReglaPuntos texto="Llegar puntual" pts={PUNTOS.puntual} />
            <ReglaPuntos texto="Llegar tarde, cada 15 min pasada la tolerancia (máx. −5)" pts={PUNTOS.tardePorBloque} />
            <ReglaPuntos texto="Quedarse hasta que pincha" pts={PUNTOS.apagoLaLuz} />
            <ReglaPuntos texto="Irse antes" pts={PUNTOS.seFueAntes} />
            <ReglaPuntos texto="No responder" pts={PUNTOS.sinResponder} />
            <ReglaPuntos texto="Bajarse a último momento" pts={PUNTOS.bajada} />
            <ReglaPuntos texto="Decir que iba y no ir" pts={PUNTOS.planton} />
          </ul>
          <p className="mt-3 text-apagado">
            El anfitrión no suma por puntualidad ni por quedarse: está en su casa. Decir que no e ir igual no suma extra: vale
            más avisar bien. En eventos sin QR cuenta si fuiste y cómo respondiste.
            Empate: gana el que fue a más juntadas.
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
      <span className={`shrink-0 font-bold tabular-nums ${pts > 0 ? "text-voy" : "text-novoy"}`}>
        {pts > 0 ? `+${pts}` : `−${Math.abs(pts)}`}
      </span>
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

const firmado = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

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

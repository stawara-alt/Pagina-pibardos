import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  borrarCanceladaDesdeLaJuntada,
  cancelarEventoAccion,
  reactivarEventoAccion,
  sinRespuestasAccion,
} from "@/app/acciones/eventos";
import { AvisosWhatsApp } from "@/components/AvisosWhatsApp";
import { Avatar } from "@/components/Avatar";
import { BotonEscanear } from "@/components/BotonEscanear";
import { EnVivo, type PersonaEnVivo } from "@/components/EnVivo";
import { faseSalida, partesDe } from "@/lib/salida";
import { LineaDeTiempo } from "@/components/LineaDeTiempo";
import { PanelPinche } from "@/components/PanelPinche";
import { Palitos } from "@/components/Palitos";
import { RsvpBotones } from "@/components/RsvpBotones";
import { Cargando, Hoja, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { puedeCorregir, puedeMostrarQR, puedePinchar } from "@/lib/asistencia";
import { formatearPesos } from "@/lib/cuentas";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { quienMarcoSalidas } from "@/lib/datos/asistencia";
import { gastosDeEvento, type Gasto } from "@/lib/datos/cuentas";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { grupoDeEvento } from "@/lib/datos/grupos";
import { JuntadaDeOtroGrupo } from "@/components/JuntadaDeOtroGrupo";
import { listarUsuarios, misPerfiles } from "@/lib/datos/usuarios";
import { ETIQUETA_TIPO, emoji, etiquetaEstado, mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { motivoNoResponder, puedeGestionarEvento } from "@/lib/permisos";
import { bajadasDeUltimoMomento } from "@/lib/rsvp";
import { diaCorto, diaLargo, diaMes, hora } from "@/lib/time";
import { nombreCorto, type Respuesta, type Usuario } from "@/lib/tipos";
import { urlBase } from "@/lib/url";

export const metadata: Metadata = { title: "Evento" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nuevo?: string; termino?: string }>;
};

export default function PaginaEvento(props: Props) {
  return (
    <Suspense fallback={<Cargando lineas={4} />}>
      <Contenido {...props} />
    </Suspense>
  );
}

const GRUPOS: { clave: Respuesta | "sin"; titulo: string; color: string }[] = [
  { clave: "voy", titulo: "Van", color: "var(--color-voy)" },
  { clave: "tal_vez", titulo: "Tal vez", color: "var(--color-talvez)" },
  { clave: "no_voy", titulo: "No van", color: "var(--color-novoy)" },
  { clave: "sin", titulo: "Sin responder", color: "var(--color-apagado)" },
];

async function Contenido({ params, searchParams }: Props) {
  const yo = await requerirUsuario();
  const { id } = await params;
  const { nuevo, termino } = await searchParams;
  if (!esUuid(id)) notFound();
  const [evento, usuarios, config, base, gastos] = await Promise.all([
    obtenerEvento(id, yo.grupo_id),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    obtenerConfiguracion(yo.grupo_id),
    urlBase(),
    gastosDeEvento(yo.grupo_id, id),
  ]);
  if (!evento) {
    // Una juntada de otro grupo (por ejemplo, un link de WhatsApp): ofrecer pasar a ese grupo
    const otro = await grupoDeEvento(id);
    if (!otro) notFound();
    const perfil = (await misPerfiles(yo.cuenta_id!)).find((p) => p.grupo_id === otro.id);
    return <JuntadaDeOtroGrupo grupo={otro} perfil={perfil} siguiente={`/e/${id}`} />;
  }

  const ahora = new Date();
  const mapa = mapaUsuarios(usuarios);
  const persona = (uid: string) => mapa.get(uid);
  const gestiono = puedeGestionarEvento(evento, yo);
  const miInvitacion = evento.invitaciones.find((i) => i.user_id === yo.id);
  const motivo = motivoNoResponder(evento, !!miInvitacion, ahora);
  const estado = etiquetaEstado(evento, ahora);
  const vigente = evento.estado === "programado" || evento.estado === "en_curso";
  const bajadas = bajadasDeUltimoMomento(evento.historial, evento.hora_citada, config.horas_ultimo_momento);
  const cumpleaneros = evento.cumpleaneros.map(persona).filter((u): u is Usuario => !!u);
  const anfitrion = evento.anfitrion_id ? persona(evento.anfitrion_id) : undefined;
  const creador = persona(evento.creado_por);
  const organizador = persona(evento.organizador_id ?? evento.creado_por);

  // Durante la juntada
  const desdeCitada = ahora.getTime() - evento.hora_citada.getTime();
  const enCurso = evento.estado === "en_curso";
  const muestroQR = vigente && evento.usa_qr && puedeMostrarQR(evento, yo) && (enCurso || desdeCitada > -12 * 3600_000);
  const pinchoYo = vigente && puedePinchar(evento, yo) && (enCurso || desdeCitada >= 0);
  // Los demás marcan su llegada escaneando el QR del anfitrión desde la app
  const yaLlegue = evento.asistencias.some((a) => a.user_id === yo.id && a.llegada);
  const escaneo =
    vigente && evento.usa_qr && !puedeMostrarQR(evento, yo) && !yaLlegue && (enCurso || desdeCitada > -2 * 3600_000);
  const sinCerrar = vigente && desdeCitada > config.horas_aviso_pinche * 3600_000;
  const corrijo = puedeCorregir(evento, yo);
  const marcaron = enCurso ? await quienMarcoSalidas(evento.id) : new Map<string, string>();
  const enVivo: PersonaEnVivo[] = evento.asistencias
    .filter((a) => a.llegada && persona(a.user_id))
    .sort((a, b) => a.llegada!.getTime() - b.llegada!.getTime())
    .map((a) => {
      const u = persona(a.user_id)!;
      const quien = marcaron.get(a.user_id);
      const partes = evento.tipo === "salida" ? partesDe(evento, a) : null;
      return {
        id: u.id,
        nombre: u.nombre,
        apodo: u.apodo,
        color: u.color,
        foto_version: u.foto_version,
        llegada: hora(a.llegada!),
        salida: a.salida ? hora(a.salida) : null,
        anfitrion: a.user_id === evento.anfitrion_id,
        marcoSalida: quien ? (quien === yo.id ? "vos" : persona(quien) ? nombreCorto(persona(quien)!) : null) : null,
        ...(partes && {
          previa: partes.previa,
          boliche: partes.boliche,
          llegadaBoliche: a.llegada_boliche ? hora(a.llegada_boliche) : null,
        }),
      };
    });

  const respuestasNoCuentan = evento.sin_respuestas || evento.es_retroactivo;
  const porGrupo = new Map<string, Usuario[]>();
  for (const inv of evento.invitaciones) {
    const u = persona(inv.user_id);
    if (!u) continue;
    const clave = inv.rsvp ?? "sin";
    porGrupo.set(clave, [...(porGrupo.get(clave) ?? []), u]);
  }
  for (const lista of porGrupo.values()) lista.sort((a, b) => nombreCorto(a).localeCompare(nombreCorto(b)));

  // Para los avisos por WhatsApp: invitados activos, sin contar a quien manda
  const invitados = evento.invitaciones
    .map((i) => persona(i.user_id))
    .filter((u): u is Usuario => !!u && u.activo && u.id !== yo.id);
  const sinResponder = (porGrupo.get("sin") ?? []).filter((u) => u.activo && u.id !== yo.id);

  return (
    <>
      <Titulo volver={{ href: "/eventos", texto: "Eventos" }}>
        <span aria-hidden>{emoji(evento)} </span>
        {titulo(evento, mapa)}
      </Titulo>

      {estado && (
        <p
          className={`-mt-2 mb-4 inline-block rounded-full px-3 py-1 text-sm font-bold ${
            evento.estado === "cancelado" ? "bg-novoy-50 text-novoy" : "bg-tinta-50 text-tinta"
          }`}
        >
          {estado}
        </p>
      )}

      {evento.tipo === "salida" ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-apagado">Organiza</dt>
          <dd className="flex items-center gap-2 font-semibold">
            {organizador && <Avatar persona={organizador} tamanio="sm" />}
            {organizador ? nombreCorto(organizador) : "—"}
          </dd>
          {anfitrion && (
            <>
              <dt className="text-apagado">Previa</dt>
              <dd className="font-semibold first-letter:uppercase">
                <span className="flex items-center gap-2">
                  <Avatar persona={anfitrion} tamanio="sm" />
                  En lo de {nombreCorto(anfitrion)}
                </span>
                <span className="block font-normal">
                  {diaLargo(evento.hora_citada)}, {hora(evento.hora_citada)}
                </span>
              </dd>
            </>
          )}
          <dt className="text-apagado">Boliche</dt>
          <dd className="font-semibold">
            {evento.lugar ?? "A definir"}
            <span className="block font-normal first-letter:uppercase">
              {anfitrion
                ? evento.hora_boliche
                  ? `${hora(evento.hora_boliche)}`
                  : "Después de la previa"
                : `${diaLargo(evento.hora_citada)}, ${hora(evento.hora_citada)}`}
            </span>
          </dd>
          {evento.estado === "pinchado" && evento.hora_pinche ? (
            <>
              <dt className="text-apagado">Terminó</dt>
              <dd className="font-semibold">A las {hora(evento.hora_pinche)}</dd>
            </>
          ) : (
            <>
              <dt className="text-apagado">Termina</dt>
              <dd className="font-semibold">Cuando se va el último del boliche</dd>
            </>
          )}
          {cumpleaneros.length > 0 && (
            <>
              <dt className="text-apagado">Cumple</dt>
              <dd className="font-semibold">🎂 {cumpleaneros.map(nombreCorto).join(", ")}</dd>
            </>
          )}
        </dl>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-apagado">Cuándo</dt>
          <dd className="font-semibold first-letter:uppercase">
            {evento.fecha_fin && diaCorto(evento.fecha_fin) !== diaCorto(evento.hora_citada)
              ? `Del ${diaCorto(evento.hora_citada)} al ${diaCorto(evento.fecha_fin)}, arranca ${hora(evento.hora_citada)}`
              : `${diaLargo(evento.hora_citada)}, ${evento.tipo === "casa" ? "llegada" : "a las"} ${hora(evento.hora_citada)}`}
          </dd>
          {evento.lugar && (
            <>
              <dt className="text-apagado">Dónde</dt>
              <dd className="font-semibold">{evento.lugar}</dd>
            </>
          )}
          <dt className="text-apagado">{anfitrion ? "Pone casa" : "Organiza"}</dt>
          <dd className="flex items-center gap-2 font-semibold">
            {(anfitrion ?? creador) && <Avatar persona={(anfitrion ?? creador)!} tamanio="sm" />}
            {anfitrion ? nombreCorto(anfitrion) : creador ? nombreCorto(creador) : "—"}
          </dd>
          <dt className="text-apagado">Tipo</dt>
          <dd className="font-semibold">
            {ETIQUETA_TIPO[evento.tipo]}
            {evento.subtipo && `: ${evento.subtipo}`}
            {!evento.usa_qr && <span className="font-normal text-apagado"> (sin QR, solo asistencia)</span>}
          </dd>
          {cumpleaneros.length > 0 && (
            <>
              <dt className="text-apagado">Cumple</dt>
              <dd className="font-semibold">🎂 {cumpleaneros.map(nombreCorto).join(", ")}</dd>
            </>
          )}
        </dl>
      )}
      {evento.notas && <p className="mt-3 rounded-xl bg-hoja p-3 text-sm whitespace-pre-line">{evento.notas}</p>}

      {miInvitacion && vigente && desdeCitada < 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-display text-2xl font-bold">¿Venís?</h2>
          <RsvpBotones eventoId={evento.id} actual={miInvitacion.rsvp} cerrado={motivo} />
        </section>
      )}

      {(muestroQR ||
        escaneo ||
        (enCurso && evento.usa_qr) ||
        pinchoYo ||
        (vigente && !evento.usa_qr && corrijo && desdeCitada >= 0)) && (
        <section className="mt-6 space-y-3">
          <h2 className="font-display text-2xl font-bold">{enCurso ? "En la juntada" : "Llegadas"}</h2>
          {sinCerrar && (pinchoYo || corrijo) && (
            <p role="status" className="rounded-xl border border-talvez/40 bg-talvez-50 px-4 py-3 text-sm font-semibold">
              Esta juntada sigue abierta. Si ya pinchó, cerrala con la hora en que terminó para que cuente en los números.
            </p>
          )}
          {escaneo && (
            <div>
              <BotonEscanear eventoId={evento.id} />
              <p className="mt-1.5 text-center text-xs text-apagado">
                Cuando llegues, escaneá el QR del celular de{" "}
                {evento.tipo === "salida" && evento.fin_previa && anfitrion && organizador && anfitrion.id !== organizador.id
                  ? `${nombreCorto(anfitrion)} o ${nombreCorto(organizador)}`
                  : anfitrion
                    ? nombreCorto(anfitrion)
                    : organizador
                      ? nombreCorto(organizador)
                      : "quien la organiza"}
                {evento.tipo === "salida" && evento.fin_previa ? " en el boliche" : ""}.
              </p>
            </div>
          )}
          {muestroQR && (
            <Link href={`/qr/${evento.id}`} className={`${clasesBoton.primario} w-full`}>
              {enCurso ? "Mostrar el QR" : "Abrir QR para las llegadas"}
            </Link>
          )}
          {enCurso && evento.usa_qr && (
            <EnVivo
              eventoId={evento.id}
              yoId={yo.id}
              personas={enVivo}
              fase={evento.tipo === "salida" ? faseSalida(evento) : undefined}
              finPrevia={evento.fin_previa ? hora(evento.fin_previa) : null}
            />
          )}
          {pinchoYo && evento.usa_qr && (
            <PanelPinche
              eventoId={evento.id}
              oscuro={false}
              mostrarAhora={desdeCitada < 24 * 3600_000}
              salida={evento.tipo === "salida"}
            />
          )}
          {vigente && !evento.usa_qr && corrijo && desdeCitada >= 0 && (
            <Link href={`/e/${evento.id}/asistencia`} className={`${clasesBoton.primario} w-full`}>
              Marcar quién fue y cerrar
            </Link>
          )}
          {enCurso && corrijo && (
            <Link href={`/e/${evento.id}/asistencia`} className="block text-center text-sm font-semibold text-tinta">
              Corregir llegadas y salidas a mano
            </Link>
          )}
        </section>
      )}

      {gestiono && evento.estado === "programado" && desdeCitada < 2 * 3600_000 && (
        <section className="mt-6">
          <AvisosWhatsApp
            destacado={nuevo === "1"}
            invitados={invitados}
            sinResponder={sinResponder}
            aviso={{
              tipo: evento.tipo,
              subtipo: evento.subtipo,
              titulo: evento.titulo,
              lugar: evento.lugar,
              hora_citada: evento.hora_citada,
              fecha_fin: evento.fecha_fin,
              hora_boliche: evento.hora_boliche,
              anfitrion: anfitrion ?? null,
              cumpleaneros,
              link: `${base}/e/${evento.id}`,
            }}
          />
        </section>
      )}

      {evento.estado === "pinchado" && (
        <>
          {termino === "1" && evento.tipo === "salida" && evento.hora_pinche && (
            <p
              role="status"
              className="mt-6 rounded-xl border border-linea bg-tinta-50 px-4 py-3 font-semibold text-tinta-oscura"
            >
              Se fue el último: la salida terminó a las {hora(evento.hora_pinche)}. Ya cuenta en la tabla.
            </p>
          )}
          <LineaDeTiempo evento={evento} usuarios={mapa} tolerancia={config.tolerancia_min} />
          {corrijo && (
            <Link href={`/e/${evento.id}/asistencia`} className="mt-3 block text-center text-sm font-semibold text-tinta">
              Corregir llegadas, salidas o quién fue
            </Link>
          )}
        </>
      )}

      {(gastos.length > 0 || evento.estado !== "cancelado") && (
        <GastosDeLaJuntada eventoId={evento.id} gastos={gastos} yoId={yo.id} mapa={mapa} />
      )}

      <Subtitulo>Respuestas</Subtitulo>
      {respuestasNoCuentan && (
        <Hoja className="mb-3 border-talvez/50 bg-talvez-50 px-4 py-3">
          <p className="font-semibold">
            {evento.es_retroactivo ? "Cargada para atrás" : "De antes de la app"}: las respuestas no suman ni restan puntos.
          </p>
          <p className="text-sm text-apagado">Cuenta quién fue y, si hay horarios, a qué hora llegó y se fue.</p>
          {evento.sin_respuestas && gestiono && (
            <form action={sinRespuestasAccion} className="mt-1">
              <input type="hidden" name="id" value={evento.id} />
              <input type="hidden" name="valor" value="0" />
              <button type="submit" className="min-h-10 text-sm font-semibold text-tinta">
                Volver a contar las respuestas
              </button>
            </form>
          )}
        </Hoja>
      )}
      <div className="space-y-3">
        {GRUPOS.map((g) => {
          // Si las respuestas no cuentan, "sin responder" no dice nada
          if (respuestasNoCuentan && g.clave === "sin") return null;
          const lista = porGrupo.get(g.clave) ?? [];
          if (lista.length === 0) return null;
          return (
            <Hoja key={g.clave} className="px-4 py-3">
              <div className="mb-2 flex items-center gap-3">
                <h3 className="font-bold">{g.titulo}</h3>
                <Palitos n={lista.length} color={g.color} />
                <span className="ml-auto font-display text-2xl font-bold" style={{ color: g.color }}>
                  {lista.length}
                </span>
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-2">
                {lista.map((u) => (
                  <li key={u.id} className="flex items-center gap-1.5">
                    <Avatar persona={u} tamanio="sm" />
                    <span className="font-semibold">{nombreCorto(u)}</span>
                    {bajadas.has(u.id) && <span className="text-xs font-bold text-novoy">se bajó a último momento</span>}
                  </li>
                ))}
              </ul>
            </Hoja>
          );
        })}
      </div>

      {!respuestasNoCuentan && gestiono && evento.estado === "pinchado" && (
        <form action={sinRespuestasAccion} className="mt-2">
          <input type="hidden" name="id" value={evento.id} />
          <input type="hidden" name="valor" value="1" />
          <button type="submit" className="min-h-11 w-full text-sm font-semibold text-tinta">
            ¿Era de antes de la app? Que no cuenten las respuestas
          </button>
        </form>
      )}

      {evento.historial.length > 0 && (
        <details className="group mt-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-tinta">
            Historial de respuestas
            <span className="transition-transform group-open:rotate-180" aria-hidden>
              ▾
            </span>
          </summary>
          <ol className="space-y-1 text-sm">
            {[...evento.historial].reverse().map((c, i) => {
              const u = persona(c.user_id);
              return (
                <li key={i} className="flex gap-2">
                  <span className="w-24 shrink-0 text-apagado">
                    {diaMes(c.at)} {hora(c.at)}
                  </span>
                  <span>
                    <strong>{u ? nombreCorto(u) : "Alguien"}</strong>{" "}
                    {c.de ? `pasó de ${TEXTO_RSVP[c.de]} a ${TEXTO_RSVP[c.a]}` : `respondió ${TEXTO_RSVP[c.a]}`}
                  </span>
                </li>
              );
            })}
          </ol>
        </details>
      )}

      {gestiono && (
        <section className="mt-8 space-y-3 border-t border-linea pt-6">
          {evento.estado !== "cancelado" && (
            <Link href={`/e/${evento.id}/editar`} className={`${clasesBoton.secundario} w-full`}>
              {vigente ? "Editar" : "Editar datos o invitados"}
            </Link>
          )}
          {(vigente || (evento.estado === "pinchado" && yo.rol === "admin")) && (
            <details className="group">
              <summary className={`${clasesBoton.peligro} w-full cursor-pointer list-none`}>Cancelar evento</summary>
              <form action={cancelarEventoAccion} className="mt-3 rounded-xl bg-novoy-50 p-4">
                <input type="hidden" name="id" value={evento.id} />
                <p className="mb-3 text-sm">
                  {vigente
                    ? "Queda marcado como cancelado y no cuenta para las estadísticas. Acordate de avisar en el grupo."
                    : "Ya terminó: si la cancelás, deja de contar para la tabla y las estadísticas (nadie suma ni resta por esta juntada). Las llegadas y salidas quedan guardadas por si la volvés a contar."}
                </p>
                <button type="submit" className="min-h-11 w-full rounded-xl bg-novoy px-4 font-bold text-white">
                  Sí, cancelarlo
                </button>
              </form>
            </details>
          )}
          {evento.estado === "cancelado" && (!evento.cancelada_ya_terminada || yo.rol === "admin") && (
            <form action={reactivarEventoAccion}>
              <input type="hidden" name="id" value={evento.id} />
              <button type="submit" className={`${clasesBoton.secundario} w-full`}>
                {evento.cancelada_ya_terminada ? "Volver a contarla" : "Volver a programarlo"}
              </button>
            </form>
          )}
          {evento.estado === "cancelado" && yo.rol === "admin" && (
            <details className="group">
              <summary className={`${clasesBoton.peligro} w-full cursor-pointer list-none`}>Borrar del todo</summary>
              <form action={borrarCanceladaDesdeLaJuntada} className="mt-3 rounded-xl bg-novoy-50 p-4">
                <input type="hidden" name="id" value={evento.id} />
                <p className="mb-3 text-sm">
                  Desaparece de la lista con sus respuestas. Si tenía gastos, quedan en Cuentas (sin juntada).
                </p>
                <button type="submit" className="min-h-11 w-full rounded-xl bg-novoy px-4 font-bold text-white">
                  Sí, borrarla
                </button>
              </form>
            </details>
          )}
        </section>
      )}
    </>
  );
}

function GastosDeLaJuntada({
  eventoId,
  gastos,
  yoId,
  mapa,
}: {
  eventoId: string;
  gastos: Gasto[];
  yoId: string;
  mapa: Map<string, Usuario>;
}) {
  const total = gastos.reduce((s, g) => s + g.monto, 0);
  const miParte = gastos.reduce((s, g) => s + (g.partes.find((p) => p.user_id === yoId)?.monto ?? 0), 0);
  return (
    <section>
      <Subtitulo
        extra={
          gastos.length > 0 && (
            <Link href="/cuentas" className="text-sm font-semibold text-tinta">
              Quién le debe a quién
            </Link>
          )
        }
      >
        Gastos
      </Subtitulo>
      {gastos.length === 0 ? (
        <p className="mb-3 text-sm text-apagado">¿Alguien pagó algo para todos? Cargalo y se divide entre los que fueron.</p>
      ) : (
        <Hoja className="mb-3">
          <ul className="divide-y divide-linea">
            {gastos.map((g) => {
              const u = mapa.get(g.pagado_por);
              return (
                <li key={g.id}>
                  <Link href={`/cuentas/${g.id}`} className="flex items-center gap-3 px-4 py-2.5">
                    {u && <Avatar persona={u} tamanio="sm" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{g.descripcion}</span>
                      <span className="block text-sm text-apagado">
                        {g.pagado_por === yoId ? "Pagaste vos" : `Pagó ${u ? nombreCorto(u) : "alguien"}`}, entre{" "}
                        {g.partes.length}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{formatearPesos(g.monto)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="flex justify-between border-t border-linea px-4 py-2.5 text-sm">
            <span>
              Total <strong className="tabular-nums">{formatearPesos(total)}</strong>
            </span>
            <span>
              Te toca <strong className="tabular-nums">{formatearPesos(miParte)}</strong>
            </span>
          </p>
        </Hoja>
      )}
      <Link href={`/cuentas/nuevo?evento=${eventoId}`} className={`${clasesBoton.secundario} w-full`}>
        <span aria-hidden className="text-xl leading-none">
          +
        </span>
        Agregar gasto
      </Link>
    </section>
  );
}

const TEXTO_RSVP: Record<Respuesta, string> = {
  voy: "Voy",
  no_voy: "No voy",
  tal_vez: "Tal vez",
};

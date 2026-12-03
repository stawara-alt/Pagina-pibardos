import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { BotonEscanear } from "@/components/BotonEscanear";
import { puedeMostrarQR } from "@/lib/asistencia";
import { InstalarApp } from "@/components/InstalarApp";
import { Palitos } from "@/components/Palitos";
import { RsvpBotones } from "@/components/RsvpBotones";
import { Cargando, Hoja, Subtitulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { formatearPesos } from "@/lib/cuentas";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { resumenCuentas } from "@/lib/datos/cuentas";
import { proximoEventoPara, type EventoResumen } from "@/lib/datos/eventos";
import { eventosSinCerrar } from "@/lib/datos/asistencia";
import { puedeCorregir, puedePinchar } from "@/lib/asistencia";
import { listarPendientes, listarUsuarios } from "@/lib/datos/usuarios";
import { emoji, etiquetaEstado, mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { motivoNoResponder } from "@/lib/permisos";
import { diaLargo, hora, proximoCumple } from "@/lib/time";
import { cumpleLegible } from "@/lib/validacion";
import { nombreCorto, type Usuario } from "@/lib/tipos";

export default function Inicio() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const yo = await requerirUsuario();
  const config = await obtenerConfiguracion(yo.grupo_id);
  const [proximo, usuarios, abiertas, cuentas, pedidos] = await Promise.all([
    proximoEventoPara(yo.grupo_id, yo.id),
    listarUsuarios(yo.grupo_id),
    eventosSinCerrar(yo.grupo_id, config.horas_aviso_pinche),
    resumenCuentas(yo.grupo_id),
    yo.rol === "admin" ? listarPendientes(yo.grupo_id) : Promise.resolve([]),
  ]);
  const miSaldo = cuentas.saldos.get(yo.id) ?? 0;
  // Juntadas que ya deberían haber pinchado y que me toca cerrar
  const paraCerrar = abiertas.filter((e) => puedePinchar(e, yo) || puedeCorregir(e, yo));
  const ahora = new Date();
  const mapa = mapaUsuarios(usuarios);

  const cumples = usuarios
    .filter((u) => u.cumple)
    .map((u) => ({ u, ...proximoCumple(u.cumple!, ahora) }))
    .filter((c) => c.dias <= 60)
    .sort((a, b) => a.dias - b.dias)
    .slice(0, 5);

  return (
    <>
      <h1 className="mb-5 font-display text-5xl leading-[0.9] font-extrabold">Hola, {nombreCorto(yo)}</h1>

      {pedidos.length > 0 && (
        <Link
          href="/admin#pedidos"
          className="mb-3 flex items-center gap-3 rounded-2xl border border-talvez/40 bg-talvez-50 px-4 py-3"
        >
          <span className="flex shrink-0 -space-x-2">
            {pedidos.slice(0, 3).map((p) => (
              <Avatar key={p.id} persona={p} tamanio="sm" className="ring-2 ring-talvez-50" />
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">
              {pedidos.length === 1 ? `${nombreCorto(pedidos[0])} pidió entrar` : `${pedidos.length} pidieron entrar`} al grupo
            </span>
            <span className="block text-sm text-apagado">Tocá para aprobar o rechazar.</span>
          </span>
          <span className="font-bold text-tinta" aria-hidden>
            ›
          </span>
        </Link>
      )}

      {paraCerrar.map((e) => (
        <Link
          key={e.id}
          href={`/e/${e.id}`}
          className="mb-3 flex items-center gap-3 rounded-2xl border border-talvez/40 bg-talvez-50 px-4 py-3"
        >
          <span className="text-2xl" aria-hidden>
            🌙
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">¿Ya pinchó?</span>
            <span className="block text-sm text-apagado">
              {titulo(e, mapa)} sigue abierta desde el {diaLargo(e.hora_citada)}. Cerrala para que cuente.
            </span>
          </span>
          <span className="font-bold text-tinta" aria-hidden>
            ›
          </span>
        </Link>
      ))}

      {proximo ? (
        <TarjetaProxima evento={proximo} usuarios={mapa} ahora={ahora} yoId={yo.id} />
      ) : (
        <Hoja className="p-5">
          <p className="font-display text-2xl font-bold">No hay nada armado</p>
          <p className="mt-1 text-apagado">¿Ponés casa vos? Armala y avisale al grupo por WhatsApp.</p>
          <Link href="/e/nuevo" className={`${clasesBoton.primario} mt-4 w-full`}>
            Armar una juntada
          </Link>
        </Hoja>
      )}

      {proximo && (
        <Link href="/e/nuevo" className={`${clasesBoton.secundario} mt-3 w-full`}>
          Armar otra juntada
        </Link>
      )}

      {miSaldo !== 0 && (
        <Link href="/cuentas" className="mt-3 flex items-center gap-3 rounded-2xl border border-linea bg-hoja px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-apagado">{miSaldo > 0 ? "Te deben" : "Debés"}</span>
            <span className={`block font-display text-2xl font-bold tabular-nums ${miSaldo > 0 ? "text-voy" : "text-novoy"}`}>
              {formatearPesos(Math.abs(miSaldo))}
            </span>
          </span>
          <span className="text-sm font-semibold text-tinta">Ver cuentas ›</span>
        </Link>
      )}

      <Subtitulo>Próximos cumples</Subtitulo>
      {cumples.length === 0 ? (
        <p className="text-apagado">Nadie cumple en los próximos dos meses.</p>
      ) : (
        <Hoja>
          <ul className="divide-y divide-linea">
            {cumples.map(({ u, dias }) => (
              <FilaCumple key={u.id} u={u} dias={dias} />
            ))}
          </ul>
        </Hoja>
      )}

      <InstalarApp cerrable />
    </>
  );
}

function TarjetaProxima({
  evento: e,
  usuarios,
  ahora,
  yoId,
}: {
  evento: EventoResumen;
  usuarios: Map<string, Usuario>;
  ahora: Date;
  yoId: string;
}) {
  const estado = etiquetaEstado(e, ahora);
  // Escanear el QR del anfitrión: desde 2 h antes, si todavía no llegué y no soy el que lo muestra
  const escaneo =
    e.usa_qr &&
    !e.fui &&
    !puedeMostrarQR(e, { id: yoId }) &&
    (e.estado === "en_curso" || ahora.getTime() > e.hora_citada.getTime() - 2 * 3600_000);
  const cumpleaneros = e.cumpleaneros.map((id) => usuarios.get(id)).filter((u): u is Usuario => !!u);
  const motivo = motivoNoResponder(e, e.estoy_invitado, ahora);

  return (
    <Hoja className="overflow-hidden">
      <Link href={`/e/${e.id}`} className="block px-5 pt-5 pb-4">
        <p className="text-sm font-semibold text-apagado">
          {estado ?? "Próxima"}
          <span className="mx-1.5" aria-hidden>
            /
          </span>
          <span className="first-letter:uppercase">{diaLargo(e.hora_citada)}</span>
        </p>
        <p className="mt-1 font-display text-3xl leading-tight font-extrabold">
          <span aria-hidden>{emoji(e)} </span>
          {titulo(e, usuarios)}
        </p>
        <p className="mt-1 font-display text-2xl font-bold text-tinta">
          {hora(e.hora_citada)} <span className="font-sans text-base font-semibold">{e.tipo === "casa" ? "llegada" : "hs"}</span>
        </p>
        {cumpleaneros.length > 0 && (
          <p className="mt-2 text-sm font-semibold">🎂 Cumple de {cumpleaneros.map(nombreCorto).join(" y ")}</p>
        )}
      </Link>
      <div className="border-t border-linea px-5 pt-4 pb-5">
        {escaneo && <BotonEscanear eventoId={e.id} className="mb-3" />}
        {ahora.getTime() < e.hora_citada.getTime() ? (
          <RsvpBotones eventoId={e.id} actual={e.mi_respuesta} cerrado={motivo} />
        ) : (
          <Link href={`/e/${e.id}`} className={`${escaneo ? clasesBoton.secundario : clasesBoton.primario} w-full`}>
            Ya empezó: ir a la juntada
          </Link>
        )}
        <div className="mt-4 flex items-center gap-3 text-sm text-apagado">
          <Palitos n={e.van} className="text-voy" etiqueta={`${e.van} van`} />
          <span>
            <strong className="text-texto">{e.van}</strong> van
            {e.tal_vez > 0 && <>, {e.tal_vez} tal vez</>}
            {e.sin_responder > 0 && <>, {e.sin_responder} sin responder</>}
          </span>
        </div>
      </div>
    </Hoja>
  );
}

function FilaCumple({ u, dias }: { u: Usuario; dias: number }) {
  const cuando = dias === 0 ? "¡Hoy!" : dias === 1 ? "Mañana" : `En ${dias} días`;
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Avatar persona={u} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{nombreCorto(u)}</p>
        <p className="text-sm text-apagado">{cumpleLegible(u.cumple!)}</p>
      </div>
      <span className={`text-sm font-bold ${dias <= 7 ? "text-novoy" : "text-apagado"}`}>{cuando}</span>
    </li>
  );
}

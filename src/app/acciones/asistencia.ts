"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { horaEnJuntada, mensajeLlegada, puedeCorregir, puedeMostrarQR, puedePinchar } from "@/lib/asistencia";
import { requerirUsuario } from "@/lib/auth";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import {
  abrirQR,
  deshacerSalida,
  guardarAsistenciaManual,
  llegamosAlBoliche,
  marcarSalida,
  nosVamosAlBoliche,
  pinchar,
  registrarLlegada,
  type FilaManual,
  type ResultadoLlegada,
} from "@/lib/datos/asistencia";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { COOKIE_ESCANEO, MINUTOS_ESCANEO, verificarEscaneo } from "@/lib/session-token";
import { hora } from "@/lib/time";

export type MensajeLlegada = { tipo: "ok" | "aviso" | "error"; titulo: string; detalle: string };

async function textoLlegada(r: ResultadoLlegada, grupoId: string): Promise<MensajeLlegada> {
  switch (r.tipo) {
    case "llegada": {
      const { tolerancia_min } = await obtenerConfiguracion(grupoId);
      const m = mensajeLlegada(r.tardanzaMin, tolerancia_min);
      // Salidas: a qué parte llegó (el que va directo al boliche se mide contra la hora del boliche)
      if (r.parte === "boliche") return { tipo: "ok", titulo: m.titulo, detalle: `Llegaste directo al boliche 🪩. ${m.detalle}` };
      if (r.parte === "previa") return { tipo: "ok", titulo: m.titulo, detalle: `Llegaste a la previa. ${m.detalle}` };
      return { tipo: "ok", ...m };
    }
    case "boliche":
      return { tipo: "ok", titulo: "Llegaste al boliche 🪩", detalle: "Quedó marcada la hora en que entraste." };
    case "ya":
      return { tipo: "aviso", titulo: "Ya estabas", detalle: `Tu llegada quedó marcada a las ${hora(r.llegada)}.` };
    case "anfitrion":
      return {
        tipo: "aviso",
        titulo: "Sos el anfitrión 🏠",
        detalle: "Tu llegada cuenta a la hora citada: no hace falta escanear.",
      };
    case "cerrado":
      return {
        tipo: "error",
        titulo: r.estado === "cancelado" ? "Se canceló" : "Esta juntada ya pinchó",
        detalle: "Ya no se pueden marcar llegadas.",
      };
    case "no_existe":
      return { tipo: "error", titulo: "No encontré la juntada", detalle: "Probá escanear de nuevo." };
  }
}

/** Registra la llegada del escaneo guardado en la cookie firmada (hora = hora del escaneo). */
export async function confirmarLlegadaEscaneada(eventoId: string): Promise<MensajeLlegada> {
  const yo = await requerirUsuario();
  const almacen = await cookies();
  const escaneo = await verificarEscaneo(almacen.get(COOKIE_ESCANEO)?.value);
  if (!escaneo || escaneo.eventoId !== eventoId || Date.now() - escaneo.at > MINUTOS_ESCANEO * 60_000) {
    return {
      tipo: "error",
      titulo: "Escaneá el QR",
      detalle: "Para marcar tu llegada, escaneá el QR del celular del anfitrión.",
    };
  }
  almacen.delete(COOKIE_ESCANEO);
  // El QR tiene que ser de una juntada de tu grupo
  if (!(await obtenerEvento(eventoId, yo.grupo_id))) {
    return {
      tipo: "error",
      titulo: "Ese QR es de otro grupo",
      detalle: "Entraste con una cuenta de otro grupo. Cambiá de grupo desde Vos y escaneá de nuevo.",
    };
  }
  const r = await registrarLlegada(eventoId, yo.id, new Date(escaneo.at), "qr");
  return textoLlegada(r, yo.grupo_id);
}

/** "Llegué": para el que muestra el QR (organizador de una cena o evento). */
export async function llegueYo(eventoId: string): Promise<MensajeLlegada> {
  const yo = await requerirUsuario();
  const evento = esUuid(eventoId) ? await obtenerEvento(eventoId, yo.grupo_id) : null;
  if (!evento || !puedeMostrarQR(evento, yo)) {
    return { tipo: "error", titulo: "No se pudo", detalle: "Solo el que muestra el QR puede marcar su llegada así." };
  }
  return textoLlegada(await registrarLlegada(eventoId, yo.id, new Date(), "boton"), yo.grupo_id);
}

export async function abrirModoQR(eventoId: string): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  const evento = esUuid(eventoId) ? await obtenerEvento(eventoId, yo.grupo_id) : null;
  if (!evento || !puedeMostrarQR(evento, yo)) return { error: "No podés mostrar el QR de esta juntada." };
  await abrirQR(eventoId, yo.id);
  return {};
}

export async function marcarSalidaAccion(eventoId: string, userId: string): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  if (!esUuid(eventoId) || !esUuid(userId)) return { error: "Datos inválidos." };
  if (!(await obtenerEvento(eventoId, yo.grupo_id))) return { error: "Ese evento no existe." };
  const r = await marcarSalida(eventoId, userId, yo.id, new Date());
  if (!r.ok) return { error: r.error };
  // Se fue el último de la salida: terminó sola
  if (r.termino) redirect(`/e/${eventoId}?termino=1`);
  refresh();
  return {};
}

/** Salidas: termina la previa. Los que no van al boliche quedan con la salida a esa hora. */
export async function nosVamosAlBolicheAccion(eventoId: string, van: string[]): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  if (!esUuid(eventoId) || !van.every(esUuid)) return { error: "Datos inválidos." };
  if (!(await obtenerEvento(eventoId, yo.grupo_id))) return { error: "Ese evento no existe." };
  const r = await nosVamosAlBoliche(eventoId, van, yo.id, new Date());
  if (!r.ok) return { error: r.error };
  if (r.termino) redirect(`/e/${eventoId}?termino=1`);
  refresh();
  return {};
}

/** Salidas: entraron al boliche los que venían de la previa. */
export async function llegamosAlBolicheAccion(eventoId: string): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  if (!esUuid(eventoId)) return { error: "Datos inválidos." };
  if (!(await obtenerEvento(eventoId, yo.grupo_id))) return { error: "Ese evento no existe." };
  const r = await llegamosAlBoliche(eventoId, yo.id, new Date());
  if (!r.ok) return { error: r.error };
  refresh();
  return {};
}

export async function deshacerSalidaAccion(eventoId: string, userId: string): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  if (!esUuid(eventoId) || !esUuid(userId)) return { error: "Datos inválidos." };
  if (!(await obtenerEvento(eventoId, yo.grupo_id))) return { error: "Ese evento no existe." };
  const r = await deshacerSalida(eventoId, userId, yo.id);
  if (!r.ok) return { error: r.error };
  refresh();
  return {};
}

/** Pinchó: con la hora actual o con una hora cargada a mano ("HH:MM"). */
export async function pincharAccion(eventoId: string, horaManual: string | null): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  const evento = esUuid(eventoId) ? await obtenerEvento(eventoId, yo.grupo_id) : null;
  if (!evento) return { error: "Ese evento no existe." };
  if (!puedePinchar(evento, yo)) return { error: "Solo el que abrió el QR o un admin pueden marcar que pinchó." };
  let at = new Date();
  if (horaManual) {
    if (!/^\d{1,2}:\d{2}$/.test(horaManual)) return { error: "Hora inválida." };
    at = horaEnJuntada(horaManual, evento.hora_citada);
    if (at.getTime() > Date.now() + 5 * 60_000) return { error: "Esa hora todavía no pasó." };
  }
  const r = await pinchar(eventoId, yo.id, at);
  if (!r.ok) return { error: r.error };
  refresh();
  return {};
}

export type EstadoForm = { error?: string; ok?: string } | null;

/** Correcciones a mano y carga de juntadas pasadas. */
export async function guardarAsistencia(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const id = String(fd.get("id") ?? "");
  const evento = esUuid(id) ? await obtenerEvento(id, yo.grupo_id) : null;
  if (!evento) return { error: "Ese evento no existe." };
  if (!puedeCorregir(evento, yo)) return { error: "Solo el creador, el anfitrión o un admin pueden corregir la asistencia." };

  const conHorarios = evento.usa_qr || evento.es_retroactivo;
  const leerHora = (campo: string): Date | null | "error" => {
    const v = String(fd.get(campo) ?? "").trim();
    if (!v) return null;
    if (!/^\d{1,2}:\d{2}$/.test(v)) return "error";
    try {
      return horaEnJuntada(v, evento.hora_citada);
    } catch {
      return "error";
    }
  };

  // Solo personas de este grupo
  const delGrupo = new Set((await listarUsuarios(yo.grupo_id, { incluirInactivos: true })).map((u) => u.id));
  const personas = [...new Set(fd.getAll("persona").map(String))].filter((x) => esUuid(x) && delGrupo.has(x));
  const esSalida = evento.tipo === "salida";
  const conPrevia = esSalida && !!evento.anfitrion_id;
  const filas: FilaManual[] = [];
  for (const uid of personas) {
    const fue = fd.get(`fue_${uid}`) === "on";
    const llegada = conHorarios ? leerHora(`llegada_${uid}`) : null;
    const salida = conHorarios ? leerHora(`salida_${uid}`) : null;
    const alBoliche = conHorarios && conPrevia ? leerHora(`llegada_boliche_${uid}`) : null;
    if (llegada === "error" || salida === "error" || alBoliche === "error") {
      return { error: "Hay una hora mal escrita (tiene que ser HH:MM)." };
    }
    if (!esSalida) {
      filas.push({ user_id: uid, fue, llegada: fue ? llegada : null, salida: fue ? salida : null });
      continue;
    }
    // Salidas: a qué partes fue. Sin previa, todos son del boliche.
    const previa = conPrevia ? uid === evento.anfitrion_id || fd.get(`previa_${uid}`) === "on" : false;
    const boliche = conPrevia ? fd.get(`boliche_${uid}`) === "on" : true;
    if (fue && !previa && !boliche) return { error: "Marcá si cada uno fue a la previa, al boliche o a los dos." };
    // El que fue directo al boliche llegó a la hora del boliche
    const llegadaFinal = previa ? llegada : (alBoliche ?? llegada);
    filas.push({
      user_id: uid,
      fue,
      llegada: fue ? llegadaFinal : null,
      salida: fue ? salida : null,
      previa: fue ? previa : null,
      boliche: fue ? boliche : null,
      llegada_boliche: fue && boliche ? (conPrevia ? (previa ? alBoliche : llegadaFinal) : llegadaFinal) : null,
    });
  }
  const finPrevia = conHorarios && conPrevia ? leerHora("fin_previa") : null;
  const inicioBoliche = conHorarios && conPrevia ? leerHora("inicio_boliche") : null;
  if (finPrevia === "error" || inicioBoliche === "error") return { error: "Hay una hora mal escrita (tiene que ser HH:MM)." };

  let horaPinche: Date | null = null;
  const pincheTexto = String(fd.get("pinche") ?? "").trim();
  if (pincheTexto) {
    if (!/^\d{1,2}:\d{2}$/.test(pincheTexto)) return { error: "La hora del pinche tiene que ser HH:MM." };
    horaPinche = horaEnJuntada(pincheTexto, evento.hora_citada);
  }
  const r = await guardarAsistenciaManual(id, yo.id, filas, {
    cerrar: fd.get("cerrar") === "1",
    horaPinche,
    ...(conHorarios && conPrevia && { finPrevia, inicioBoliche }),
  });
  if (!r.ok) return { error: r.error };
  if (fd.get("cerrar") === "1") redirect(`/e/${id}`);
  refresh();
  return { ok: "Guardado. Los cambios quedan registrados." };
}

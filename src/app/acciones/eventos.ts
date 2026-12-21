"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requerirAdmin, requerirUsuario } from "@/lib/auth";
import {
  actualizarEvento,
  borrarEventoCancelado,
  cancelarEvento,
  marcarSinRespuestas,
  crearEvento,
  esUuid,
  obtenerEvento,
  reactivarEvento,
  responder,
  type DatosEvento,
} from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { diaMes, sumarDias } from "@/lib/time";
import { puedeGestionarEvento } from "@/lib/permisos";
import { desdeInputs } from "@/lib/time";
import type { Respuesta } from "@/lib/tipos";
import { primerError } from "@/lib/validacion";

export type EstadoForm = { error?: string; ok?: string } | null;

const textoOpcional = (max: number) =>
  z
    .string()
    .nullable()
    .transform((s) => (s ?? "").trim())
    .refine((s) => s.length <= max, `Máximo ${max} caracteres`)
    .transform((s) => (s === "" ? null : s));

const esquemaEvento = z
  .object({
    tipo: z.enum(["casa", "cena", "especial", "salida"], {
      message: "Elegí qué tipo de evento es",
    }),
    anfitrion_id: z.string().nullable(),
    organizador_id: z.string().nullable(),
    hay_previa: z.string().nullable(),
    hora_boliche: z
      .string()
      .nullable()
      .transform((s) => (s ?? "").trim() || null)
      .refine((s) => s === null || /^\d{1,2}:\d{2}$/.test(s), "Revisá la hora del boliche"),
    subtipo: textoOpcional(30),
    titulo: textoOpcional(60),
    lugar: textoOpcional(80),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Poné la fecha"),
    hora: z.string().regex(/^\d{1,2}:\d{2}$/, "Poné la hora"),
    fecha_fin: z.string().nullable(),
    usa_qr: z.string().nullable(),
    notas: textoOpcional(300),
  })
  .superRefine((d, ctx) => {
    if (d.tipo === "casa" && !(d.anfitrion_id && esUuid(d.anfitrion_id))) {
      ctx.addIssue({ code: "custom", message: "Elegí quién pone casa" });
    }
    if (d.tipo === "salida" && d.hay_previa === "on" && !(d.anfitrion_id && esUuid(d.anfitrion_id))) {
      ctx.addIssue({
        code: "custom",
        message: "Elegí en lo de quién es la previa",
      });
    }
    if (d.organizador_id && !esUuid(d.organizador_id)) {
      ctx.addIssue({ code: "custom", message: "Elegí quién organiza" });
    }
    if (d.tipo === "cena" && !d.lugar) {
      ctx.addIssue({ code: "custom", message: "Poné dónde es la cena" });
    }
    if (d.tipo === "especial" && !d.subtipo && !d.titulo) {
      ctx.addIssue({
        code: "custom",
        message: "Poné qué es (recital, viaje, partido…) o un título",
      });
    }
  });

function leerLista(fd: FormData, campo: string): string[] {
  return [...new Set(fd.getAll(campo).filter((x): x is string => typeof x === "string" && esUuid(x)))];
}

export async function guardarEvento(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const idEditar = typeof fd.get("id") === "string" && fd.get("id") ? String(fd.get("id")) : null;

  const campos = [
    "tipo",
    "anfitrion_id",
    "organizador_id",
    "hay_previa",
    "hora_boliche",
    "subtipo",
    "titulo",
    "lugar",
    "fecha",
    "hora",
    "fecha_fin",
    "usa_qr",
    "notas",
  ];
  const crudo: Record<string, string | null> = {};
  for (const c of campos) {
    const v = fd.get(c);
    crudo[c] = typeof v === "string" ? v : null;
  }
  const r = esquemaEvento.safeParse(crudo);
  if (!r.success) return { error: primerError(r.error) };
  const d = r.data;

  const conPrevia = d.tipo === "salida" && d.hay_previa === "on";
  let horaCitada: Date;
  let fechaFin: Date | null = null;
  let horaBoliche: Date | null = null;
  try {
    horaCitada = desdeInputs(d.fecha, d.hora);
    // Salida con previa: la hora es la de la previa; el boliche, si es "antes", es al día siguiente (pasada la medianoche)
    if (conPrevia && d.hora_boliche) {
      horaBoliche = desdeInputs(d.fecha, d.hora_boliche);
      if (horaBoliche.getTime() <= horaCitada.getTime()) horaBoliche = sumarDias(horaBoliche, 1);
    }
    if (d.tipo === "especial" && d.fecha_fin) {
      fechaFin = desdeInputs(d.fecha_fin, "23:59");
      if (fechaFin.getTime() < horaCitada.getTime()) return { error: "La fecha de fin es anterior al inicio." };
    }
  } catch {
    return { error: "Revisá la fecha y la hora." };
  }

  // Solo personas activas que existan
  const activos = new Set((await listarUsuarios(yo.grupo_id)).map((u) => u.id));
  const anfitrion = d.tipo === "casa" || conPrevia ? d.anfitrion_id : null;
  if (anfitrion && !activos.has(anfitrion)) return { error: "Esa persona no está activa." };
  // En una salida se elige quién organiza (por defecto, el que la crea)
  const organizador = d.tipo === "salida" ? d.organizador_id || yo.id : null;
  if (organizador && !activos.has(organizador)) return { error: "Quien organiza no está activo." };
  const cumpleaneros = leerLista(fd, "cumpleaneros").filter((id) => activos.has(id));
  // El anfitrión, el organizador y los cumpleañeros siempre están invitados
  const invitados = [
    ...new Set([
      ...leerLista(fd, "invitados"),
      ...cumpleaneros,
      ...(anfitrion ? [anfitrion] : []),
      ...(organizador ? [organizador] : []),
    ]),
  ].filter((id) => activos.has(id));
  if (invitados.length === 0) return { error: "Invitá al menos a una persona." };

  const datos: DatosEvento = {
    tipo: d.tipo,
    subtipo: d.tipo === "especial" ? d.subtipo : null,
    titulo: d.titulo,
    lugar: d.lugar,
    hora_citada: horaCitada,
    fecha_fin: fechaFin,
    anfitrion_id: anfitrion,
    organizador_id: organizador,
    hora_boliche: horaBoliche,
    usa_qr: d.tipo === "especial" ? d.usa_qr === "on" : true,
    notas: d.notas,
    invitados,
    cumpleaneros,
  };

  if (idEditar) {
    const evento = await obtenerEvento(idEditar, yo.grupo_id);
    if (!evento) return { error: "Ese evento no existe." };
    if (!puedeGestionarEvento(evento, yo))
      return {
        error: "Solo quien la creó, el anfitrión, el organizador o un admin pueden editarla.",
      };
    // Al editar se conservan invitados inactivos que ya estaban (no aparecen en el formulario)
    const inactivosQueEstaban = evento.invitaciones.map((i) => i.user_id).filter((id) => !activos.has(id));
    datos.invitados = [...new Set([...datos.invitados, ...inactivosQueEstaban])];
    await actualizarEvento(idEditar, datos, yo.id);
    redirect(`/e/${idEditar}`);
  }

  // Una juntada que ya pasó se carga "retroactiva": sin QR, y después se marca quién fue
  if (horaCitada.getTime() < Date.now() - 60 * 60_000) {
    const id = await crearEvento(yo.grupo_id, datos, yo.id, {
      retroactivo: true,
    });
    redirect(`/e/${id}/asistencia`);
  }
  const id = await crearEvento(yo.grupo_id, datos, yo.id);
  redirect(`/e/${id}?nuevo=1`);
}

const RESPUESTAS: Respuesta[] = ["voy", "no_voy", "tal_vez"];

export async function responderEvento(eventoId: string, respuesta: Respuesta): Promise<{ error?: string }> {
  const yo = await requerirUsuario();
  if (!esUuid(eventoId) || !RESPUESTAS.includes(respuesta)) return { error: "Respuesta inválida." };
  if (!(await obtenerEvento(eventoId, yo.grupo_id))) return { error: "Ese evento no existe." };
  const r = await responder(eventoId, yo.id, respuesta);
  if (!r.ok) return { error: r.error };
  refresh();
  return {};
}

export async function cancelarEventoAccion(fd: FormData): Promise<void> {
  const yo = await requerirUsuario();
  const id = String(fd.get("id") ?? "");
  const evento = await obtenerEvento(id, yo.grupo_id);
  if (!evento || !puedeGestionarEvento(evento, yo)) redirect("/eventos");
  // Las que vienen o están en curso: quien la gestiona. Las que ya terminaron: solo un admin.
  const vigente = evento.estado === "programado" || evento.estado === "en_curso";
  if (vigente || (evento.estado === "pinchado" && yo.rol === "admin")) await cancelarEvento(id, yo.id);
  redirect(`/e/${id}`);
}

export async function reactivarEventoAccion(fd: FormData): Promise<void> {
  const yo = await requerirUsuario();
  const id = String(fd.get("id") ?? "");
  const evento = await obtenerEvento(id, yo.grupo_id);
  if (!evento || !puedeGestionarEvento(evento, yo)) redirect("/eventos");
  // Una que ya había terminado solo la devuelve un admin (vuelve a sumar puntos)
  if (evento.cancelada_ya_terminada && yo.rol !== "admin") redirect(`/e/${id}`);
  await reactivarEvento(id, yo.id);
  redirect(`/e/${id}`);
}

/** Solo admins: borrar una juntada cancelada (desde la lista, deslizando, o desde la juntada). */
export async function borrarCanceladaAccion(id: string): Promise<{ error?: string }> {
  const admin = await requerirAdmin();
  if (!esUuid(id)) return { error: "Esa juntada no existe." };
  const evento = await obtenerEvento(id, admin.grupo_id);
  if (!evento) return { error: "Esa juntada ya no existe." };
  if (evento.estado !== "cancelado") return { error: "Solo se pueden borrar las juntadas canceladas." };
  const mapa = mapaUsuarios(await listarUsuarios(admin.grupo_id, { incluirInactivos: true }));
  await borrarEventoCancelado(id, admin.grupo_id, admin.id, `${titulo(evento, mapa)} (${diaMes(evento.hora_citada)})`);
  refresh();
  return {};
}

export async function borrarCanceladaDesdeLaJuntada(fd: FormData): Promise<void> {
  const r = await borrarCanceladaAccion(String(fd.get("id") ?? ""));
  if (!r.error) redirect("/eventos");
}

/** Juntada de antes de la app: que las respuestas (voy / no voy / sin responder) no cuenten para los puntos. */
export async function sinRespuestasAccion(fd: FormData): Promise<void> {
  const yo = await requerirUsuario();
  const id = String(fd.get("id") ?? "");
  const evento = esUuid(id) ? await obtenerEvento(id, yo.grupo_id) : null;
  if (!evento || !puedeGestionarEvento(evento, yo) || evento.estado !== "pinchado") return;
  await marcarSinRespuestas(id, yo.grupo_id, fd.get("valor") === "1", yo.id);
  refresh();
}

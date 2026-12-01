"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoForm } from "@/components/FormConAccion";
import { requerirUsuario } from "@/lib/auth";
import {
  formatearPesos,
  parsearMonto,
  puedeBorrarPago,
  puedeEditarGasto,
  puedeRegistrarPago,
  repartirIgual,
  type Parte,
} from "@/lib/cuentas";
import {
  actualizarGasto,
  borrarGasto,
  borrarPago,
  crearGasto,
  crearPago,
  gastoPorId,
  guardarAlias,
  pagoPorId,
} from "@/lib/datos/cuentas";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";

function texto(fd: FormData, campo: string): string {
  const v = fd.get(campo);
  return typeof v === "string" ? v.trim() : "";
}

function fechaValida(f: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCDate() === Number(m[3]) && Number(m[1]) >= 2000 && Number(m[1]) <= 2100;
}

/** A dónde volver después de guardar: la juntada o Cuentas. */
function destino(fd: FormData): string {
  const v = texto(fd, "volver");
  return /^\/e\/[0-9a-f-]{36}$/i.test(v) ? v : "/cuentas";
}

export async function guardarGastoAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const idEditar = texto(fd, "id") || null;
  const existente = idEditar ? await gastoPorId(idEditar, yo.grupo_id) : null;
  if (idEditar) {
    if (!existente) return { error: "Ese gasto ya no existe." };
    if (!puedeEditarGasto(existente, yo)) return { error: "Solo quien lo cargó, quien pagó o un admin pueden cambiarlo." };
  }

  const descripcion = texto(fd, "descripcion");
  if (!descripcion) return { error: "Poné qué se pagó (pizzas, birra, nafta…)." };
  if (descripcion.length > 60) return { error: "La descripción puede tener hasta 60 caracteres." };

  const m = parsearMonto(texto(fd, "monto"));
  if (!m.ok) return { error: m.error };
  const monto = m.centavos;

  const fecha = texto(fd, "fecha");
  if (!fechaValida(fecha)) return { error: "Revisá la fecha." };

  // Personas que se pueden elegir: las activas, más las que ya estaban en el gasto
  const usuarios = await listarUsuarios(yo.grupo_id, { incluirInactivos: true });
  const yaEstaban = new Set(existente ? [existente.pagado_por, ...existente.partes.map((p) => p.user_id)] : []);
  const elegibles = new Set(usuarios.filter((u) => u.activo || yaEstaban.has(u.id)).map((u) => u.id));

  const pagadoPor = texto(fd, "pagado_por");
  if (!elegibles.has(pagadoPor)) return { error: "Elegí quién pagó." };

  let eventId: string | null = texto(fd, "event_id") || null;
  if (eventId) {
    if (!esUuid(eventId) || !(await obtenerEvento(eventId, yo.grupo_id))) eventId = null;
  }

  const participantes = [...new Set(fd.getAll("participantes").filter((x): x is string => typeof x === "string"))].filter(
    (id) => elegibles.has(id),
  );
  if (participantes.length === 0) return { error: "Marcá entre quiénes se divide." };

  let partes: Parte[];
  if (texto(fd, "modo") === "montos") {
    partes = [];
    for (const id of participantes) {
      const t = texto(fd, `parte_${id}`);
      if (t === "" || /^0+([.,]0*)?$/.test(t)) continue;
      const p = parsearMonto(t);
      if (!p.ok) return { error: `Revisá lo que le toca a cada uno: ${p.error}` };
      partes.push({ user_id: id, monto: p.centavos });
    }
    if (partes.length === 0) return { error: "Poné cuánto le toca a cada uno." };
    const suma = partes.reduce((s, p) => s + p.monto, 0);
    if (suma !== monto) {
      return {
        error: `Lo que le toca a cada uno suma ${formatearPesos(suma)} y el gasto es de ${formatearPesos(monto)}. Tiene que dar igual.`,
      };
    }
  } else {
    partes = repartirIgual(monto, participantes);
  }

  const datos = { descripcion, monto, pagado_por: pagadoPor, fecha, event_id: eventId, partes };
  if (idEditar) await actualizarGasto(idEditar, datos);
  else await crearGasto(yo.grupo_id, datos, yo.id);
  redirect(destino(fd));
}

export async function borrarGastoAccion(fd: FormData): Promise<void> {
  const yo = await requerirUsuario();
  const id = texto(fd, "id");
  const gasto = esUuid(id) ? await gastoPorId(id, yo.grupo_id) : null;
  if (gasto && puedeEditarGasto(gasto, yo)) await borrarGasto(id, yo.grupo_id);
  redirect("/cuentas");
}

export async function registrarPagoAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  let de = texto(fd, "de");
  let a = texto(fd, "a");
  // Desde "Anotar otro pago": "Le pagué a X" o "X me pagó"
  const sentido = texto(fd, "sentido");
  if (sentido) {
    const otro = texto(fd, "persona");
    if (!esUuid(otro)) return { error: "Elegí con quién." };
    [de, a] = sentido === "me_pagaron" ? [otro, yo.id] : [yo.id, otro];
  }
  if (!esUuid(de) || !esUuid(a) || de === a) return { error: "Elegí quién paga y a quién." };
  if (!puedeRegistrarPago({ de, a }, yo)) return { error: "Un pago lo marca el que paga, el que cobra o un admin." };
  const ids = new Set((await listarUsuarios(yo.grupo_id, { incluirInactivos: true })).map((u) => u.id));
  if (!ids.has(de) || !ids.has(a)) return { error: "Esa persona no es del grupo." };
  const m = parsearMonto(texto(fd, "monto"));
  if (!m.ok) return { error: m.error };
  await crearPago(yo.grupo_id, { de, a, monto: m.centavos }, yo.id);
  // La deuda puede desaparecer de la lista (y su formulario con ella): el aviso va arriba de todo
  redirect(`/cuentas?anotado=${m.centavos}`);
}

export async function deshacerPagoAccion(fd: FormData): Promise<void> {
  const yo = await requerirUsuario();
  const id = texto(fd, "id");
  const pago = esUuid(id) ? await pagoPorId(id, yo.grupo_id) : null;
  if (pago && puedeBorrarPago(pago, yo)) {
    await borrarPago(id, yo.grupo_id);
    refresh();
  }
}

export async function guardarAliasAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const alias = texto(fd, "alias");
  if (alias.length > 60) return { error: "Hasta 60 caracteres." };
  await guardarAlias(yo.id, alias || null);
  refresh();
  return { ok: alias ? "Guardado. Lo van a ver los que te tengan que pagar." : "Listo, sacaste tu alias." };
}

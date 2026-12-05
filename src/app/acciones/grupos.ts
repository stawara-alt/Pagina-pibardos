"use server";

import { redirect } from "next/navigation";
import type { EstadoForm } from "@/components/FormConAccion";
import {
  borrarCookieSesion,
  guardarCookieGrupo,
  guardarCookieSesion,
  olvidarPerfiles,
  perfilesRecordados,
  recordarPerfil,
  requerirUsuario,
} from "@/lib/auth";
import { normalizarCodigo } from "@/lib/codigo-grupo";
import { grupoPorCodigo } from "@/lib/datos/grupos";
import { crearPedido, guardarFoto, misPerfiles, perfilParaVincular, verificarPin, vincularCuentas } from "@/lib/datos/usuarios";
import { esUuid } from "@/lib/datos/eventos";
import { leerFotoDelForm } from "@/lib/foto";
import { mensajeErrorPin } from "@/lib/mensajes-pin";
import { rutaSegura } from "@/lib/rutas";
import { CAMPOS_PERSONA, esquemaDatosUsuario, esquemaPin, leerForm, primerError } from "@/lib/validacion";
import type { EstadoPedido } from "./sesion";

function texto(fd: FormData, campo: string): string {
  const v = fd.get(campo);
  return typeof v === "string" ? v.trim() : "";
}

export type EstadoCambio = { error?: string; pedirPin?: boolean } | null;

/**
 * Pasar a otro de mis grupos. Si ese perfil ya entró en este celular, sin PIN;
 * si no (otro celular, o un admin le cerró las sesiones), pide el PIN de ese grupo.
 */
export async function pasarAGrupo(_prev: EstadoCambio, fd: FormData): Promise<EstadoCambio> {
  const yo = await requerirUsuario();
  const id = texto(fd, "id");
  const destino = (await misPerfiles(yo.cuenta_id!)).find((p) => p.id === id);
  if (!destino) return { error: "Ese grupo no está entre los tuyos." };
  if (destino.pendiente) return { error: "Todavía no te aprobaron en ese grupo." };
  if (!destino.activo) return { error: "En ese grupo tu perfil está desactivado. Hablá con un admin de ahí." };
  const siguiente = rutaSegura(texto(fd, "next") || "/");
  if (destino.id === yo.id) redirect(siguiente);

  const recordado = (await perfilesRecordados()).some((r) => r.uid === destino.id && r.sv === destino.session_version);
  let version = destino.session_version;
  if (!recordado) {
    const pin = texto(fd, "pin");
    if (!pin) return { pedirPin: true };
    if (!/^\d{4}$/.test(pin)) return { pedirPin: true, error: "El PIN tiene 4 números." };
    const r = await verificarPin(destino.id, pin);
    if (!r.ok) return { pedirPin: true, error: mensajeErrorPin(r) };
    version = r.usuario.session_version;
  }
  await guardarCookieSesion(destino.id, version);
  await guardarCookieGrupo(destino.grupo_codigo);
  redirect(siguiente);
}

/** "Sumarme a otro grupo": con el código, a la página para pedir entrar (o vincular). */
export async function buscarGrupo(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  await requerirUsuario();
  const codigo = normalizarCodigo(texto(fd, "codigo"));
  if (!codigo) return { error: "El código tiene de 2 a 12 letras o números." };
  if (!(await grupoPorCodigo(codigo))) return { error: `No hay ningún grupo con el código ${codigo}. Revisalo.` };
  redirect(`/grupos/unirme?codigo=${codigo}`);
}

/** Pedir entrar a otro grupo con mis datos (y, si quiero, mi mismo PIN y mi foto). */
export async function sumarmeAGrupo(_prev: EstadoPedido, fd: FormData): Promise<EstadoPedido> {
  const yo = await requerirUsuario();
  const grupo = await grupoPorCodigo(normalizarCodigo(texto(fd, "codigo")) ?? "");
  if (!grupo) return { error: "Ese grupo ya no existe." };
  const perfiles = await misPerfiles(yo.cuenta_id!);
  if (perfiles.some((p) => p.grupo_id === grupo.id)) return { error: `Ya estás en ${grupo.nombre}. Entrá desde Tus grupos.` };

  const datos = esquemaDatosUsuario.safeParse(leerForm(fd, CAMPOS_PERSONA));
  if (!datos.success) return { error: primerError(datos.error) };
  const mismoPin = texto(fd, "pin_modo") !== "otro";
  let pin: string | null = null;
  if (!mismoPin) {
    const p = esquemaPin.safeParse(fd.get("pin"));
    if (!p.success) return { error: primerError(p.error) };
    if (fd.get("pin") !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };
    pin = p.data;
  }
  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };

  const r = await crearPedido(
    grupo.id,
    { ...datos.data, pin },
    {
      cuentaId: yo.cuenta_id,
      copiarPinDe: mismoPin ? yo.id : undefined,
      copiarFotoDe: foto.accion === "nada" && yo.foto_version != null ? yo.id : undefined,
    },
  );
  if (!r.ok) return { error: r.error };
  if (foto.accion === "poner") await guardarFoto(r.id, foto.bytes, foto.tipo);
  // Se creó desde este celular con la sesión abierta: cuando lo aprueben, pasa sin PIN
  await recordarPerfil(r.id, r.sessionVersion);
  redirect(`/grupos/unirme?codigo=${grupo.codigo}`);
}

/** "Ya estoy en ese grupo con otra cuenta": la vinculo con su PIN. */
export async function vincularPerfil(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const grupo = await grupoPorCodigo(normalizarCodigo(texto(fd, "codigo")) ?? "");
  if (!grupo) return { error: "Ese grupo ya no existe." };
  const id = texto(fd, "persona");
  const perfil = esUuid(id) ? await perfilParaVincular(id, grupo.id) : null;
  if (!perfil || perfil.pendiente) return { error: "Elegí tu nombre de la lista." };
  if (!perfil.activo) return { error: "Ese perfil está desactivado. Hablá con un admin de ese grupo." };
  if (perfil.cuenta_id !== yo.cuenta_id) {
    const pin = texto(fd, "pin");
    if (!/^\d{4}$/.test(pin)) return { error: "Poné el PIN que usás en ese grupo (4 números)." };
    const r = await verificarPin(perfil.id, pin);
    if (!r.ok) return { error: mensajeErrorPin(r) };
    await vincularCuentas(yo.cuenta_id!, perfil.cuenta_id);
  }
  await recordarPerfil(perfil.id, perfil.session_version);
  redirect(`/grupos?vinculado=${grupo.codigo}`);
}

/** "No soy yo": cierra la sesión de este celular y va a la lista de ese grupo. */
export async function salirYEntrarA(fd: FormData): Promise<void> {
  const grupo = await grupoPorCodigo(normalizarCodigo(texto(fd, "codigo")) ?? "");
  await borrarCookieSesion();
  await olvidarPerfiles();
  if (grupo) await guardarCookieGrupo(grupo.codigo);
  redirect("/login");
}

"use server";

import bcrypt from "bcryptjs";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { guardarCookieSesion, recordarPerfil, requerirAdmin, requerirUsuario } from "@/lib/auth";
import { guardarConfiguracion, guardarConteoDesde, guardarPuntos } from "@/lib/datos/configuracion";
import { CAMPOS_PUNTOS, leerPuntos } from "@/lib/calculos/puntos";
import { esUuid, registrarAuditoria } from "@/lib/datos/eventos";
import {
  actualizarDatosUsuario,
  aprobarPedido,
  perfilesConMismoPin,
  rechazarPedido,
  cambiarPin,
  cambiarRolYEstado,
  cantidadAdminsActivos,
  cerrarSesionesDe,
  crearUsuario,
  guardarFoto,
  quitarFoto,
  usuarioPorId,
} from "@/lib/datos/usuarios";
import { sql } from "@/lib/db";
import { leerFotoDelForm, type FotoDelForm } from "@/lib/foto";
import { CAMPOS_PERSONA, esquemaDatosUsuario, esquemaPin, leerForm, primerError } from "@/lib/validacion";
import { z } from "zod";
import { normalizarCodigo } from "@/lib/codigo-grupo";

export type EstadoForm = { error?: string; ok?: string } | null;


async function aplicarFoto(userId: string, foto: FotoDelForm) {
  if (foto.accion === "poner") await guardarFoto(userId, foto.bytes, foto.tipo);
  if (foto.accion === "quitar") await quitarFoto(userId);
}

// ---------------------------------------------------------------------
// Perfil propio

export async function actualizarMiPerfil(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const r = esquemaDatosUsuario.safeParse(leerForm(fd, CAMPOS_PERSONA));
  if (!r.success) return { error: primerError(r.error) };
  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };
  await actualizarDatosUsuario(yo.id, r.data);
  await aplicarFoto(yo.id, foto);
  refresh();
  return { ok: "Guardado." };
}

export async function cambiarMiPin(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirUsuario();
  const actual = String(fd.get("pin_actual") ?? "");
  const nuevo = esquemaPin.safeParse(fd.get("pin"));
  if (!nuevo.success) return { error: primerError(nuevo.error) };
  if (fd.get("pin") !== fd.get("pin2")) return { error: "Los dos PIN nuevos no coinciden." };

  const [fila] = await sql<{ pin_hash: string }[]>`select pin_hash from users where id = ${yo.id}`;
  if (!fila || !(await bcrypt.compare(actual, fila.pin_hash))) return { error: "El PIN actual no es correcto." };

  // En tus otros grupos también, si tenían este mismo PIN
  const otros = yo.cuenta_id ? await perfilesConMismoPin(yo.cuenta_id, yo.id, actual) : [];
  await cambiarPin(yo.id, nuevo.data);
  for (const id of otros) {
    await cambiarPin(id, nuevo.data);
    await recordarPerfil(id, await cerrarSesionesDe(id));
  }
  // Cierra las sesiones de otros dispositivos y renueva la de este
  const version = await cerrarSesionesDe(yo.id);
  await guardarCookieSesion(yo.id, version);
  return {
    ok:
      `PIN cambiado${otros.length === 1 ? " (también en tu otro grupo)" : otros.length > 1 ? ` (también en tus otros ${otros.length} grupos)` : ""}. ` +
      "Se cerró la sesión en tus otros dispositivos.",
  };
}

// ---------------------------------------------------------------------
// Admin: personas

export async function crearPersona(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const admin = await requerirAdmin();
  const r = esquemaDatosUsuario.safeParse(leerForm(fd, CAMPOS_PERSONA));
  if (!r.success) return { error: primerError(r.error) };
  const pin = esquemaPin.safeParse(fd.get("pin"));
  if (!pin.success) return { error: primerError(pin.error) };
  if (fd.get("pin") !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };
  const rol = fd.get("rol") === "admin" ? "admin" : "normal";
  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };

  const id = await crearUsuario(admin.grupo_id, { ...r.data, pin: pin.data, rol });
  await aplicarFoto(id, foto);
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "crear_usuario", user_id: id });
  redirect("/admin");
}

export async function editarPersona(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const admin = await requerirAdmin();
  const id = String(fd.get("id") ?? "");
  if (!esUuid(id)) return { error: "Persona inválida." };
  const antes = await usuarioPorId(id, admin.grupo_id);
  if (!antes) return { error: "Esa persona no existe." };

  const r = esquemaDatosUsuario.safeParse(leerForm(fd, CAMPOS_PERSONA));
  if (!r.success) return { error: primerError(r.error) };
  const rol = fd.get("rol") === "admin" ? "admin" : "normal";
  const activo = fd.get("activo") === "on";

  // Que nunca quede el grupo sin admin
  const dejaDeSerAdmin = antes.rol === "admin" && antes.activo && (rol !== "admin" || !activo);
  if (dejaDeSerAdmin && (await cantidadAdminsActivos(admin.grupo_id)) <= 1) {
    return { error: "Tiene que quedar al menos un admin activo." };
  }

  const pinNuevo = String(fd.get("pin") ?? "");
  if (pinNuevo) {
    const p = esquemaPin.safeParse(pinNuevo);
    if (!p.success) return { error: primerError(p.error) };
    if (pinNuevo !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };
  }
  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };

  await actualizarDatosUsuario(id, r.data);
  await aplicarFoto(id, foto);
  await cambiarRolYEstado(id, rol, activo);
  if (pinNuevo) {
    await cambiarPin(id, pinNuevo);
    await registrarAuditoria(sql, { actor_id: admin.id, accion: "cambiar_pin", user_id: id });
  }
  if (antes.rol !== rol) {
    await registrarAuditoria(sql, { actor_id: admin.id, accion: "cambiar_rol", user_id: id, antes: antes.rol, despues: rol });
  }
  if (antes.activo !== activo) {
    await registrarAuditoria(sql, {
      actor_id: admin.id,
      accion: activo ? "activar_usuario" : "desactivar_usuario",
      user_id: id,
    });
    if (!activo) await cerrarSesionesDe(id);
  }
  if (id === admin.id && (rol !== "admin" || !activo)) redirect("/");
  refresh();
  return { ok: pinNuevo ? "Guardado. El PIN nuevo ya funciona." : "Guardado." };
}

export async function cerrarSesionesPersona(fd: FormData): Promise<void> {
  const admin = await requerirAdmin();
  const id = String(fd.get("id") ?? "");
  if (!esUuid(id) || !(await usuarioPorId(id, admin.grupo_id))) return;
  await cerrarSesionesDe(id);
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "cerrar_sesiones", user_id: id });
  if (id === admin.id) redirect("/login");
  redirect(`/admin/personas/${id}?sesiones=cerradas`);
}

// ---------------------------------------------------------------------
// Admin: configuración

const entero = (min: number, max: number, nombre: string) =>
  z.coerce
    .number({ message: `${nombre}: poné un número` })
    .int(`${nombre}: tiene que ser un número entero`)
    .min(min, `${nombre}: mínimo ${min}`)
    .max(max, `${nombre}: máximo ${max}`);

const esquemaConfig = z.object({
  nombre_grupo: z.string().trim().min(1, "Poné el nombre del grupo").max(30, "Nombre del grupo: máximo 30 caracteres"),
  codigo: z
    .string()
    .transform((c, ctx) => {
      const n = normalizarCodigo(c);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "El código tiene que tener de 2 a 12 letras o números." });
        return z.NEVER;
      }
      return n;
    }),
  tolerancia_min: entero(0, 60, "Tolerancia"),
  umbral_salida_min: entero(0, 180, "Umbral de salida"),
  horas_aviso_pinche: entero(1, 48, "Aviso de pinche"),
  horas_ultimo_momento: entero(1, 72, "Último momento"),
});

export async function guardarConfig(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const admin = await requerirAdmin();
  const r = esquemaConfig.safeParse(
    leerForm(fd, ["nombre_grupo", "codigo", "tolerancia_min", "umbral_salida_min", "horas_aviso_pinche", "horas_ultimo_momento"]),
  );
  if (!r.success) return { error: primerError(r.error) };
  const g = await guardarConfiguracion(admin.grupo_id, r.data);
  if (!g.ok) return { error: g.error };
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "editar_configuracion", despues: JSON.stringify(r.data) });
  refresh();
  return { ok: "Configuración guardada." };
}

/** Solo el PIN, para cuando alguien se lo olvidó (el admin llega desde el WhatsApp que le mandaron). */
export async function ponerPinNuevo(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const admin = await requerirAdmin();
  const id = String(fd.get("id") ?? "");
  const persona = esUuid(id) ? await usuarioPorId(id, admin.grupo_id) : null;
  if (!persona) return { error: "Esa persona no es del grupo." };
  const pin = String(fd.get("pin") ?? "");
  const p = esquemaPin.safeParse(pin);
  if (!p.success) return { error: primerError(p.error) };
  if (pin !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };
  await cambiarPin(id, pin);
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "cambiar_pin", user_id: id });
  return { ok: "Listo. Pasale el PIN nuevo por WhatsApp: ya puede entrar (y si quiere, lo cambia desde Vos)." };
}

/** Aprobar a alguien que pidió entrar al grupo. */
export async function aprobarPedidoAccion(fd: FormData): Promise<void> {
  const admin = await requerirAdmin();
  const id = String(fd.get("id") ?? "");
  const persona = esUuid(id) ? await aprobarPedido(id, admin.grupo_id) : null;
  if (persona) await registrarAuditoria(sql, { actor_id: admin.id, accion: "aprobar_pedido", user_id: id });
  redirect(persona ? `/admin?aprobado=${id}` : "/admin");
}

/** Rechazar un pedido para entrar (se borra). */
export async function rechazarPedidoAccion(fd: FormData): Promise<void> {
  const admin = await requerirAdmin();
  const id = String(fd.get("id") ?? "");
  if (esUuid(id)) await rechazarPedido(id, admin.grupo_id);
  refresh();
}

/** Cuánto vale cada cosa en la tabla general del grupo. */
export async function guardarPuntosAccion(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const admin = await requerirAdmin();
  const r = leerPuntos(leerForm(fd, CAMPOS_PUNTOS.map((c) => c.clave)));
  if (!r.ok) return { error: r.error };
  await guardarPuntos(admin.grupo_id, r.puntos);
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "editar_puntos", despues: JSON.stringify(r.puntos) });
  refresh();
  return { ok: "Listo: la tabla ya se calcula con estos puntos." };
}

export async function puntosDeFabricaAccion(): Promise<void> {
  const admin = await requerirAdmin();
  await guardarPuntos(admin.grupo_id, null);
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "editar_puntos", despues: "de fábrica" });
  redirect("/admin?puntos=fabrica#puntos");
}

/** Arranca el conteo de estadísticas de cero desde ahora. No borra nada. */
export async function reiniciarConteoAccion(): Promise<void> {
  const admin = await requerirAdmin();
  await guardarConteoDesde(admin.grupo_id, new Date());
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "reiniciar_conteo" });
  redirect("/admin?conteo=reiniciado#conteo");
}

export async function deshacerReinicioAccion(): Promise<void> {
  const admin = await requerirAdmin();
  await guardarConteoDesde(admin.grupo_id, null);
  await registrarAuditoria(sql, { actor_id: admin.id, accion: "deshacer_reinicio_conteo" });
  redirect("/admin?conteo=deshecho#conteo");
}

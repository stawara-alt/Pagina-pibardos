"use server";

import { redirect } from "next/navigation";
import {
  borrarCookieGrupo,
  borrarCookieSesion,
  guardarCookieGrupo,
  guardarCookieSesion,
  leerCookieGrupo,
  olvidarPerfiles,
  usuarioActual,
} from "@/lib/auth";
import { normalizarCodigo } from "@/lib/codigo-grupo";
import { esUuid } from "@/lib/datos/eventos";
import { crearGrupoConAdmin, grupoPorCodigo } from "@/lib/datos/grupos";
import { crearPedido, guardarFoto, verificarPin } from "@/lib/datos/usuarios";
import { sql } from "@/lib/db";
import { leerFotoDelForm } from "@/lib/foto";
import { rutaSegura } from "@/lib/rutas";
import { CAMPOS_PERSONA, esquemaDatosUsuario, esquemaPin, leerForm, primerError } from "@/lib/validacion";

export type ResultadoLogin = { error: string } | undefined;

export async function iniciarSesion(userId: string, pin: string, next: string): Promise<ResultadoLogin> {
  if (!esUuid(userId)) return { error: "Elegí tu nombre de la lista." };
  if (!/^\d{4}$/.test(pin)) return { error: "El PIN tiene 4 números." };

  const r = await verificarPin(userId, pin);
  if (!r.ok) {
    if (r.motivo === "bloqueado") {
      return { error: `Demasiados intentos. Probá de nuevo en ${r.minutos} min o pedile al admin que te cambie el PIN.` };
    }
    if (r.motivo === "pin_incorrecto") {
      return {
        error:
          r.restantes === 1
            ? "PIN incorrecto. Te queda 1 intento antes de que se bloquee 15 min."
            : `PIN incorrecto. Te quedan ${r.restantes} intentos.`,
      };
    }
    return { error: "No encontramos ese usuario." };
  }
  await guardarCookieSesion(r.usuario.id, r.usuario.session_version);
  // Se recuerda el grupo en este celular para la próxima vez
  const [g] = await sql<{ codigo: string }[]>`
    select g.codigo from users u join grupos g on g.id = u.grupo_id where u.id = ${r.usuario.id}
  `;
  if (g) await guardarCookieGrupo(g.codigo);
  redirect(rutaSegura(next));
}

export async function cerrarSesion() {
  await borrarCookieSesion();
  await olvidarPerfiles();
  redirect("/login");
}

/** Sale de todo y olvida el grupo: la próxima vez pide el código. */
export async function cambiarDeGrupo() {
  await borrarCookieSesion();
  await borrarCookieGrupo();
  await olvidarPerfiles();
  redirect("/login");
}

export type EstadoForm = { error?: string; ok?: string } | null;

/** Entrar escribiendo el código del grupo (por ejemplo TS). */
export async function elegirGrupo(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const codigo = normalizarCodigo(String(fd.get("codigo") ?? ""));
  if (!codigo) return { error: "El código tiene de 2 a 12 letras o números." };
  const grupo = await grupoPorCodigo(codigo);
  if (!grupo) return { error: `No hay ningún grupo con el código ${codigo}. Revisalo o creá un grupo nuevo.` };
  await guardarCookieGrupo(grupo.codigo);
  const next = rutaSegura(String(fd.get("next") ?? "/"));
  redirect(next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`);
}

/** Crear un grupo nuevo: quien lo crea queda como admin. */
export async function crearGrupo(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const nombre = String(fd.get("nombre_grupo") ?? "").trim();
  if (!nombre) return { error: "Poné el nombre del grupo." };
  if (nombre.length > 30) return { error: "El nombre del grupo puede tener hasta 30 caracteres." };
  const codigo = normalizarCodigo(String(fd.get("codigo") ?? ""));
  if (!codigo) return { error: "El código tiene que tener de 2 a 12 letras o números." };

  const datos = esquemaDatosUsuario.safeParse(leerForm(fd, CAMPOS_PERSONA));
  if (!datos.success) return { error: primerError(datos.error) };
  // Si ya tiene sesión, el grupo nuevo queda entre los suyos (y puede usar su mismo PIN y su foto)
  const yo = await usuarioActual();
  const mismoPin = !!yo && fd.get("pin_modo") !== "otro";
  let pinNuevo: string | null = null;
  if (!mismoPin) {
    const pin = esquemaPin.safeParse(fd.get("pin"));
    if (!pin.success) return { error: primerError(pin.error) };
    if (fd.get("pin") !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };
    pinNuevo = pin.data;
  }
  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };

  const r = await crearGrupoConAdmin(
    { codigo, nombre },
    { ...datos.data, pin: pinNuevo },
    yo
      ? {
          cuentaId: yo.cuenta_id,
          copiarPinDe: mismoPin ? yo.id : undefined,
          copiarFotoDe: foto.accion === "nada" && yo.foto_version != null ? yo.id : undefined,
        }
      : {},
  );
  if (!r.ok) return { error: r.error };
  if (foto.accion === "poner") await guardarFoto(r.userId, foto.bytes, foto.tipo);
  await guardarCookieSesion(r.userId, r.sessionVersion);
  await guardarCookieGrupo(codigo);
  redirect("/");
}

export type EstadoPedido = { error: string } | { ok: true; id: string; nombre: string } | null;

/** "No estoy en la lista": la persona se anota sola y queda esperando que un admin la apruebe. */
export async function pedirEntrar(_prev: EstadoPedido, fd: FormData): Promise<EstadoPedido> {
  const codigo = await leerCookieGrupo();
  const grupo = codigo ? await grupoPorCodigo(codigo) : null;
  if (!grupo) return { error: "No sé a qué grupo querés entrar. Volvé y escribí el código del grupo." };

  const datos = esquemaDatosUsuario.safeParse(leerForm(fd, CAMPOS_PERSONA));
  if (!datos.success) return { error: primerError(datos.error) };
  const pin = esquemaPin.safeParse(fd.get("pin"));
  if (!pin.success) return { error: primerError(pin.error) };
  if (fd.get("pin") !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };
  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };

  const r = await crearPedido(grupo.id, { ...datos.data, pin: pin.data });
  if (!r.ok) return { error: r.error };
  if (foto.accion === "poner") await guardarFoto(r.id, foto.bytes, foto.tipo);
  return { ok: true, id: r.id, nombre: datos.data.apodo ?? datos.data.nombre };
}

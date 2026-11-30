"use server";

import { redirect } from "next/navigation";
import { borrarCookieSesion, guardarCookieSesion } from "@/lib/auth";
import { esUuid } from "@/lib/datos/eventos";
import { crearPrimerAdmin, guardarFoto, verificarPin } from "@/lib/datos/usuarios";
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
  redirect(rutaSegura(next));
}

export async function cerrarSesion() {
  await borrarCookieSesion();
  redirect("/login");
}

export type EstadoForm = { error?: string; ok?: string } | null;

export async function configurarPrimerAdmin(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const datos = esquemaDatosUsuario.safeParse(
    leerForm(fd, CAMPOS_PERSONA),
  );
  if (!datos.success) return { error: primerError(datos.error) };

  const pin = esquemaPin.safeParse(fd.get("pin"));
  if (!pin.success) return { error: primerError(pin.error) };
  if (fd.get("pin") !== fd.get("pin2")) return { error: "Los dos PIN no coinciden." };

  const foto = leerFotoDelForm(fd);
  if (foto.accion === "error") return { error: foto.error };

  const u = await crearPrimerAdmin({ ...datos.data, pin: pin.data });
  if (!u) redirect("/login");
  if (foto.accion === "poner") await guardarFoto(u.id, foto.bytes, foto.tipo);
  await guardarCookieSesion(u.id, u.session_version);
  redirect("/");
}

import type { Metadata } from "next";
import Link from "next/link";
import { InstalarApp } from "@/components/InstalarApp";
import { Suspense } from "react";
import { cambiarDeGrupo, cerrarSesion } from "@/app/acciones/sesion";
import { actualizarMiPerfil, cambiarMiPin } from "@/app/acciones/usuarios";
import { Avatar } from "@/components/Avatar";
import { CamposPersona } from "@/components/CamposPersona";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Subtitulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { nombreCorto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Tu perfil" };

export default function PaginaPerfil() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

async function Contenido() {
  const yo = await requerirUsuario();
  return (
    <>
      <header className="mb-6 flex items-center gap-4">
        <Avatar persona={yo} tamanio="xl" />
        <div className="min-w-0">
          <h1 className="truncate font-display text-[2.6rem] leading-[0.95] font-extrabold">{nombreCorto(yo)}</h1>
          <p className="text-apagado">{yo.rol === "admin" ? "Admin del grupo" : yo.nombre}</p>
        </div>
      </header>

      {yo.rol === "admin" && (
        <Link href="/admin" className={`${clasesBoton.secundario} mb-2 w-full justify-between`}>
          Admin: personas y configuración
          <span aria-hidden>›</span>
        </Link>
      )}

      <Subtitulo>Tus datos</Subtitulo>
      <FormConAccion accion={actualizarMiPerfil} textoBoton="Guardar mis datos">
        <CamposPersona valores={yo} />
      </FormConAccion>

      <Subtitulo>Cambiar PIN</Subtitulo>
      <FormConAccion accion={cambiarMiPin} textoBoton="Cambiar PIN" limpiarAlGuardar>
        <div>
          <Etiqueta htmlFor="perfil-pin_actual">PIN actual</Etiqueta>
          <input id="perfil-pin_actual" name="pin_actual" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required className="campo text-center tracking-[0.5em]" autoComplete="current-password" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Etiqueta htmlFor="perfil-pin">PIN nuevo</Etiqueta>
            <input id="perfil-pin" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
          </div>
          <div>
            <Etiqueta htmlFor="perfil-pin2">Repetilo</Etiqueta>
            <input id="perfil-pin2" name="pin2" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
          </div>
        </div>
      </FormConAccion>

      <InstalarApp />

      <div className="mt-10 space-y-3">
        <form action={cerrarSesion}>
          <button type="submit" className={`${clasesBoton.peligro} w-full`}>
            Cerrar sesión en este celular
          </button>
        </form>
        <form action={cambiarDeGrupo}>
          <button type="submit" className={`${clasesBoton.secundario} w-full`}>
            Cambiar de grupo
          </button>
        </form>
        <p className="text-center text-xs text-apagado">
          ¿Querés armar otro grupo?{" "}
          <Link href="/crear" className="font-bold text-tinta">
            Crear un grupo nuevo
          </Link>
        </p>
      </div>
    </>
  );
}

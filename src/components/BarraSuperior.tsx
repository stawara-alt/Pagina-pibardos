import Link from "next/link";
import { Suspense } from "react";
import { cambiarDeGrupo } from "@/app/acciones/sesion";
import { Avatar } from "./Avatar";
import { usuarioActual } from "@/lib/auth";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";

/**
 * Arriba de todo: "Juntadas" lleva a la pantalla principal (¿Cuál es tu grupo?)
 * cerrando la sesión. A la derecha, el grupo y tu foto (va a tu perfil).
 */
export function BarraSuperior() {
  return (
    <div className="mb-4 flex min-h-11 items-center justify-between gap-3">
      <form action={cambiarDeGrupo}>
        <button
          type="submit"
          title="Salir y volver a la pantalla principal"
          className="group flex min-h-11 items-center gap-1.5 font-display text-2xl font-extrabold tracking-tight text-tinta"
        >
          Juntadas
          <svg
            viewBox="0 0 24 24"
            className="size-[18px] text-apagado group-hover:text-tinta"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />
          </svg>
          <span className="sr-only">: salir y volver a la pantalla principal</span>
        </button>
      </form>
      <Suspense fallback={null}>
        <GrupoYPerfil />
      </Suspense>
    </div>
  );
}

async function GrupoYPerfil() {
  const yo = await usuarioActual();
  if (!yo) return null;
  const config = await obtenerConfiguracion(yo.grupo_id);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Link
        href="/grupos"
        className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-apagado hover:text-tinta"
        aria-label={`${config.nombre_grupo}: tus grupos`}
      >
        <span className="truncate">{config.nombre_grupo}</span>
        <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M7 10l5 5 5-5" />
        </svg>
      </Link>
      <Link href="/perfil" aria-label="Tu perfil" className="shrink-0">
        <Avatar persona={yo} tamanio="sm" />
      </Link>
    </div>
  );
}

"use client";

import { startTransition, useActionState, useId } from "react";
import { pasarAGrupo, type EstadoCambio } from "@/app/acciones/grupos";
import { clasesBoton } from "./ui";

/**
 * "Entrar" a otro de mis grupos. Si ese perfil ya entró en este celular pasa directo;
 * si no, aparece el campo del PIN de ese grupo.
 */
export function BotonPasarAGrupo({
  id,
  grupo,
  next = "/",
  texto = "Entrar",
  grande = false,
}: {
  id: string;
  grupo: string;
  next?: string;
  texto?: string;
  grande?: boolean;
}) {
  const [estado, enviar, pendiente] = useActionState<EstadoCambio, FormData>(pasarAGrupo, null);
  const idPin = useId();
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => enviar(fd));
      }}
      className={grande ? "w-full" : ""}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="next" value={next} />
      {estado?.pedirPin && (
        <div className="mb-2">
          <label htmlFor={idPin} className="mb-1 block text-sm font-semibold">
            Tu PIN de {grupo}
          </label>
          <input
            id={idPin}
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            required
            autoFocus
            autoComplete="current-password"
            className="campo text-center text-2xl tracking-[0.5em]"
          />
        </div>
      )}
      {estado?.error && (
        <p role="alert" className="mb-2 text-sm font-semibold text-novoy">
          {estado.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pendiente}
        aria-label={`${texto}: ${grupo}`}
        className={grande ? `${clasesBoton.primario} w-full` : "min-h-11 rounded-xl bg-tinta px-4 font-bold text-white disabled:opacity-60"}
      >
        {pendiente ? "Entrando…" : texto}
      </button>
    </form>
  );
}

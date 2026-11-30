"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Mensaje, clasesBoton } from "./ui";

export type EstadoForm = { error?: string; ok?: string } | null;

/**
 * Formulario que llama a una Server Action y muestra el resultado.
 * Se envía con onSubmit (y no con action=) para que un error no borre lo que se escribió.
 */
export function FormConAccion({
  accion,
  children,
  textoBoton,
  textoEnviando = "Guardando…",
  limpiarAlGuardar = false,
  className = "",
}: {
  accion: (prev: EstadoForm, fd: FormData) => Promise<EstadoForm>;
  children: React.ReactNode;
  textoBoton: string;
  textoEnviando?: string;
  limpiarAlGuardar?: boolean;
  className?: string;
}) {
  const [estado, enviar, pendiente] = useActionState(accion, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado?.ok && limpiarAlGuardar) ref.current?.reset();
  }, [estado, limpiarAlGuardar]);

  return (
    <form
      ref={ref}
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => enviar(fd));
      }}
      className={`space-y-5 ${className}`}
    >
      {children}
      {estado?.error && <Mensaje tipo="error">{estado.error}</Mensaje>}
      {estado?.ok && <Mensaje tipo="ok">{estado.ok}</Mensaje>}
      <button type="submit" disabled={pendiente} className={`${clasesBoton.primario} w-full`}>
        {pendiente ? textoEnviando : textoBoton}
      </button>
    </form>
  );
}

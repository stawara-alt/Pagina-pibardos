"use client";

import Link from "next/link";
import { startTransition, useActionState, useId } from "react";
import { elegirGrupo, type EstadoForm } from "@/app/acciones/sesion";
import { Mensaje, clasesBoton } from "@/components/ui";

export function EntrarConCodigo({ next, codigoInvalido }: { next: string; codigoInvalido: boolean }) {
  const prefijo = useId();
  const id = (n: string) => `${prefijo}-${n}`;
  const [estado, enviar, pendiente] = useActionState<EstadoForm, FormData>(
    elegirGrupo,
    codigoInvalido ? { error: "Ese link no corresponde a ningún grupo. Escribí el código." } : null,
  );
  return (
    <div className="flex flex-1 flex-col">
      <p className="font-display text-xl font-bold text-tinta">Juntadas</p>
      <h1 className="mt-1 font-display text-5xl leading-[0.9] font-extrabold">¿Cuál es tu grupo?</h1>
      <p className="mt-3 text-apagado">Escribí el código que te pasaron tus amigos.</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.currentTarget);
          startTransition(() => enviar(fd));
        }}
      >
        <input type="hidden" name="next" value={next} />
        <label htmlFor={id("codigo")} className="sr-only">
          Código del grupo
        </label>
        <input
          id={id("codigo")}
          name="codigo"
          required
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={14}
          placeholder="Ej: TS"
          className="campo text-center font-display text-4xl font-extrabold tracking-[0.2em] uppercase placeholder:text-2xl placeholder:font-semibold placeholder:tracking-normal placeholder:normal-case"
        />
        {estado?.error && <Mensaje tipo="error">{estado.error}</Mensaje>}
        <button type="submit" disabled={pendiente} className={`${clasesBoton.primario} w-full`}>
          {pendiente ? "Buscando…" : "Entrar"}
        </button>
      </form>
      <div className="mt-auto pt-10 text-center">
        <p className="text-sm text-apagado">¿Tu grupo todavía no está?</p>
        <Link href="/crear" className="mt-1 inline-flex min-h-11 items-center font-bold text-tinta">
          Crear un grupo nuevo
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { responderEvento } from "@/app/acciones/eventos";
import type { Respuesta } from "@/lib/tipos";

const OPCIONES: { valor: Respuesta; texto: string; activo: string }[] = [
  { valor: "voy", texto: "Voy", activo: "border-voy bg-voy text-white" },
  { valor: "tal_vez", texto: "Tal vez", activo: "border-talvez bg-talvez text-white" },
  { valor: "no_voy", texto: "No voy", activo: "border-novoy bg-novoy text-white" },
];

export function RsvpBotones({
  eventoId,
  actual,
  cerrado,
}: {
  eventoId: string;
  actual: Respuesta | null;
  /** Si no se puede responder, el motivo (se muestra en lugar de los botones activos). */
  cerrado?: string | null;
}) {
  const [optimista, setOptimista] = useOptimistic(actual);
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const elegir = (r: Respuesta) => {
    if (cerrado || r === optimista) return;
    setError(null);
    startTransition(async () => {
      setOptimista(r);
      const res = await responderEvento(eventoId, r);
      if (res.error) setError(res.error);
    });
  };

  return (
    <div>
      <div role="group" aria-label="¿Venís?" className="grid grid-cols-3 gap-2">
        {OPCIONES.map((o) => {
          const elegido = optimista === o.valor;
          return (
            <button
              key={o.valor}
              type="button"
              aria-pressed={elegido}
              disabled={!!cerrado && !elegido}
              onClick={() => elegir(o.valor)}
              className={`min-h-12 rounded-xl border-2 px-2 font-bold transition-colors ${
                elegido ? o.activo : "border-linea bg-hoja text-texto hover:border-tinta"
              } ${cerrado ? "cursor-default" : ""} disabled:opacity-40`}
            >
              {o.texto}
            </button>
          );
        })}
      </div>
      {(error || cerrado) && (
        <p className={`mt-2 text-sm ${error ? "font-semibold text-novoy" : "text-apagado"}`} role={error ? "alert" : undefined}>
          {error ?? cerrado}
        </p>
      )}
      {pendiente && <span className="sr-only">Guardando tu respuesta</span>}
    </div>
  );
}

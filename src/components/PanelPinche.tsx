"use client";

import { useState, useTransition } from "react";
import { pincharAccion } from "@/app/acciones/asistencia";

/** Botón "Pinchó la juntada": con la hora de ahora o una hora cargada a mano. */
export function PanelPinche({
  eventoId,
  onListo,
  oscuro = true,
  mostrarAhora = true,
  salida = false,
}: {
  eventoId: string;
  onListo?: () => void;
  oscuro?: boolean;
  /** Si pasó mucho tiempo, "ahora" no tiene sentido: solo se ofrece cargar la hora. */
  mostrarAhora?: boolean;
  /** Salidas: terminan solas cuando se va el último; esto es para cerrarla igual si nadie marcó las salidas. */
  salida?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [horaPinche, setHoraPinche] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const pinchar = (h: string | null) =>
    startTransition(async () => {
      setError(null);
      const r = await pincharAccion(eventoId, h);
      if (r.error) setError(r.error);
      else onListo?.();
    });

  const principal = oscuro ? "bg-texto text-white" : "bg-tinta text-white";

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        // En una salida es por si acaso (termina sola): no compite con los botones de la salida
        className={`min-h-12 w-full rounded-xl font-bold ${salida && !oscuro ? "border border-linea bg-hoja text-texto" : principal}`}
      >
        {salida ? "Terminar la salida" : "Pinchó la juntada"}
      </button>
    );
  }
  return (
    <div className="space-y-2 rounded-2xl bg-papel p-3">
      <p className="text-center text-sm font-semibold">
        {salida
          ? "¿Ya terminó? A los que no marcaron que se fueron se les pone esa hora, sin contar como que se fueron antes."
          : "¿Pinchó? A los que siguen ahí se les marca la salida a esa hora, sin contar como que se fueron antes."}
      </p>
      {mostrarAhora && (
        <button
          type="button"
          disabled={pendiente}
          onClick={() => pinchar(null)}
          className={`min-h-12 w-full rounded-xl font-bold disabled:opacity-50 ${principal}`}
        >
          {salida ? "Terminó ahora" : "Pinchó ahora"}
        </button>
      )}
      <div className="flex gap-2">
        <input
          type="time"
          value={horaPinche}
          onChange={(e) => setHoraPinche(e.target.value)}
          aria-label={salida ? "Hora en que terminó" : "Hora en que pinchó"}
          className="campo flex-1"
        />
        <button
          type="button"
          disabled={pendiente || !horaPinche}
          onClick={() => pinchar(horaPinche)}
          className="min-h-12 rounded-xl border border-texto bg-hoja px-4 font-bold disabled:opacity-40"
        >
          {salida ? "Terminó a esa hora" : "Pinchó a esa hora"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-novoy">
          {error}
        </p>
      )}
      <button type="button" onClick={() => setAbierto(false)} className="min-h-10 w-full text-sm font-semibold text-apagado">
        Todavía no
      </button>
    </div>
  );
}

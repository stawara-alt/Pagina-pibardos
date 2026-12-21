"use client";

import { useState, useTransition } from "react";
import { deshacerSalidaAccion, marcarSalidaAccion } from "@/app/acciones/asistencia";
import { Avatar, type PersonaAvatar } from "./Avatar";
import { nombreCorto } from "@/lib/tipos";

export type PersonaEnVivo = PersonaAvatar & {
  id: string;
  llegada: string; // "22:05"
  salida: string | null; // "01:30"
  anfitrion: boolean;
  marcoSalida: string | null; // nombre de quien marcó la salida
};

/** Quién está ahora en la juntada. Cualquiera puede marcar que alguien se fue. */
export function EnVivo({
  eventoId,
  yoId,
  personas,
  salida = false,
}: {
  eventoId: string;
  yoId: string;
  personas: PersonaEnVivo[];
  /** En una salida, el de la previa también se va (y termina cuando se va el último). */
  salida?: boolean;
}) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const estan = personas.filter((p) => !p.salida);
  const seFueron = personas.filter((p) => p.salida);

  const accion = (fn: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const r = await fn();
      if (r.error) setError(r.error);
      setConfirmando(null);
    });

  return (
    <div>
      <ul className="divide-y divide-linea rounded-2xl border border-linea bg-hoja">
        {estan.length === 0 && <li className="px-4 py-3 text-apagado">Todavía no llegó nadie.</li>}
        {estan.map((p) => {
          const soyYo = p.id === yoId;
          return (
            <li key={p.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <Avatar persona={p} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{nombreCorto(p)}</p>
                <p className="text-xs text-apagado">
                  {p.anfitrion ? (salida ? "hizo la previa" : "pone casa") : `llegó ${p.llegada}`}
                </p>
              </div>
              {(!p.anfitrion || salida) &&
                (confirmando === p.id ? (
                  <span className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={pendiente}
                      onClick={() => accion(() => marcarSalidaAccion(eventoId, p.id))}
                      className="min-h-10 rounded-lg bg-texto px-3 text-sm font-bold text-white disabled:opacity-50"
                    >
                      Sí, se fue
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmando(null)}
                      className="min-h-10 px-2 text-sm font-semibold text-apagado"
                    >
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmando(p.id)}
                    className="min-h-10 rounded-lg border border-linea px-3 text-sm font-bold hover:border-texto"
                  >
                    {soyYo ? "Me voy" : "Se fue"}
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-novoy">
          {error}
        </p>
      )}
      {salida && estan.length > 0 && <p className="mt-2 text-xs text-apagado">La salida termina sola cuando se va el último.</p>}

      {seFueron.length > 0 && (
        <>
          <h3 className="mt-4 mb-1.5 text-sm font-bold">Ya se fueron</h3>
          <ul className="space-y-1.5">
            {seFueron.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-sm">
                <Avatar persona={p} tamanio="sm" />
                <span className="min-w-0 flex-1">
                  <strong>{nombreCorto(p)}</strong> se fue a las {p.salida}
                  {p.marcoSalida && <span className="text-apagado"> (marcó {p.marcoSalida})</span>}
                </span>
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => accion(() => deshacerSalidaAccion(eventoId, p.id))}
                  className="min-h-9 px-2 text-xs font-bold text-tinta disabled:opacity-50"
                >
                  Deshacer
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

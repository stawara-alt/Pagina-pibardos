"use client";

import { useState, useTransition } from "react";
import {
  deshacerSalidaAccion,
  llegamosAlBolicheAccion,
  marcarSalidaAccion,
  nosVamosAlBolicheAccion,
} from "@/app/acciones/asistencia";
import type { FaseSalida } from "@/lib/salida";
import { Avatar, type PersonaAvatar } from "./Avatar";
import { nombreCorto } from "@/lib/tipos";

export type PersonaEnVivo = PersonaAvatar & {
  id: string;
  llegada: string; // "22:05"
  salida: string | null; // "01:30"
  anfitrion: boolean;
  marcoSalida: string | null; // nombre de quien marcó la salida
  /** Salidas: si estuvo en la previa, si va (o fue) al boliche y a qué hora llegó al boliche */
  previa?: boolean;
  boliche?: boolean;
  llegadaBoliche?: string | null;
};

const ENCABEZADO: Record<FaseSalida, string> = {
  previa: "🏠 En la previa",
  en_camino: "🚕 Yendo al boliche",
  boliche: "🪩 En el boliche",
};

/** Quién está ahora en la juntada. Cualquiera puede marcar que alguien se fue. */
export function EnVivo({
  eventoId,
  yoId,
  personas,
  fase,
  finPrevia,
}: {
  eventoId: string;
  yoId: string;
  personas: PersonaEnVivo[];
  /** Salidas: en qué parte están (el de la previa también se va, y termina cuando se va el último). */
  fase?: FaseSalida;
  /** Salidas: a qué hora se fueron de la previa ("01:20") */
  finPrevia?: string | null;
}) {
  const salida = !!fase;
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [van, setVan] = useState<Set<string> | null>(null);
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

  const vanAlBoliche = van ?? new Set(estan.map((p) => p.id));
  const detalle = (p: PersonaEnVivo) => {
    if (!fase) return p.anfitrion ? "pone casa" : `llegó ${p.llegada}`;
    if (fase === "previa") return p.anfitrion ? "pone casa" : `llegó ${p.llegada}`;
    if (p.llegadaBoliche) return p.previa ? `de la previa, entró ${p.llegadaBoliche}` : `llegó directo ${p.llegadaBoliche}`;
    return fase === "en_camino" ? "yendo" : `llegó ${p.llegada}`;
  };

  return (
    <div>
      {fase && (
        <p className="mb-2 text-sm font-bold">
          {ENCABEZADO[fase]}
          {fase === "en_camino" && finPrevia && <span className="font-normal text-apagado"> desde las {finPrevia}</span>}
        </p>
      )}
      <ul className="divide-y divide-linea rounded-2xl border border-linea bg-hoja">
        {estan.length === 0 && <li className="px-4 py-3 text-apagado">Todavía no llegó nadie.</li>}
        {estan.map((p) => {
          const soyYo = p.id === yoId;
          return (
            <li key={p.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <Avatar persona={p} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{nombreCorto(p)}</p>
                <p className="text-xs text-apagado">{detalle(p)}</p>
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
                    {fase === "en_camino" && !p.llegadaBoliche ? "No va" : soyYo ? "Me voy" : "Se fue"}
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

      {/* Salidas: de la previa al boliche */}
      {fase === "previa" && estan.length > 0 && (
        <div className="mt-3">
          {!eligiendo ? (
            <button
              type="button"
              onClick={() => setEligiendo(true)}
              className="min-h-12 w-full rounded-xl border-2 border-tinta px-4 font-bold text-tinta"
            >
              Nos vamos al boliche 🪩
            </button>
          ) : (
            <div className="rounded-2xl border border-linea bg-hoja p-4">
              <p className="mb-1 font-bold">¿Quiénes van al boliche?</p>
              <p className="mb-3 text-xs text-apagado">A los que destildes se les marca que se fueron después de la previa.</p>
              <ul className="mb-3 space-y-1">
                {estan.map((p) => (
                  <li key={p.id}>
                    <label className="flex min-h-10 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        name="van"
                        value={p.id}
                        checked={vanAlBoliche.has(p.id)}
                        onChange={(e) => {
                          const nuevo = new Set(vanAlBoliche);
                          if (e.target.checked) nuevo.add(p.id);
                          else nuevo.delete(p.id);
                          setVan(nuevo);
                        }}
                        className="size-5 accent-tinta"
                      />
                      <Avatar persona={p} tamanio="sm" />
                      <span className="font-semibold">{nombreCorto(p)}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() =>
                    accion(async () => {
                      const r = await nosVamosAlBolicheAccion(eventoId, [...vanAlBoliche]);
                      if (!r.error) setEligiendo(false);
                      return r;
                    })
                  }
                  className="min-h-11 flex-1 rounded-xl bg-tinta px-4 font-bold text-white disabled:opacity-50"
                >
                  Sí, nos vamos
                </button>
                <button type="button" onClick={() => setEligiendo(false)} className="min-h-11 px-3 font-semibold text-apagado">
                  Todavía no
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {fase === "en_camino" && estan.some((p) => !p.llegadaBoliche) && (
        <button
          type="button"
          disabled={pendiente}
          onClick={() => accion(() => llegamosAlBolicheAccion(eventoId))}
          className="mt-3 min-h-12 w-full rounded-xl bg-tinta px-4 font-bold text-white disabled:opacity-50"
        >
          Llegamos al boliche
        </button>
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

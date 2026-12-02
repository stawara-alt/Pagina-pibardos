"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { clasesBoton } from "./ui";
import { estadoInstalacion, instalar, suscribirInstalacion, type EstadoInstalacion } from "@/lib/instalacion";

/** Registra el service worker (solo en producción): es lo que hace instalable la app. */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

const CLAVE_OCULTO = "pib_instalar_oculto";
const EVENTO_OCULTO = "juntadas-instalar-oculto";

function leerOculto(): boolean {
  try {
    return localStorage.getItem(CLAVE_OCULTO) === "1";
  } catch {
    return false;
  }
}
function suscribirOculto(avisar: () => void) {
  window.addEventListener(EVENTO_OCULTO, avisar);
  return () => window.removeEventListener(EVENTO_OCULTO, avisar);
}

function IconoCompartir() {
  return (
    <svg viewBox="0 0 24 24" className="inline size-5 -translate-y-0.5 text-tinta" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-label="Compartir">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}

function Instrucciones({ estado }: { estado: EstadoInstalacion }) {
  const [resultado, setResultado] = useState<"instalando" | "no" | null>(null);
  if (estado === "lista") {
    return (
      <>
        <button
          type="button"
          disabled={resultado === "instalando"}
          onClick={async () => {
            setResultado("instalando");
            const ok = await instalar();
            setResultado(ok ? null : "no");
          }}
          className={`${clasesBoton.primario} mt-3 w-full`}
        >
          Instalar la app
        </button>
        {resultado === "no" && <p className="mt-2 text-sm text-apagado">Cuando quieras, lo hacés desde acá o desde el menú del navegador.</p>}
      </>
    );
  }
  if (estado === "iphone") {
    return (
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
        <li>
          Abrila en <strong>Safari</strong>. Si la abriste desde WhatsApp, tocá el ícono de Safari o &ldquo;Abrir en Safari&rdquo;.
        </li>
        <li>
          Tocá <strong>Compartir</strong> <IconoCompartir /> (abajo de todo).
        </li>
        <li>
          Elegí <strong>Agregar a inicio</strong> y después <strong>Agregar</strong>.
        </li>
      </ol>
    );
  }
  return (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
      <li>
        Abrila en <strong>Chrome</strong>. Si la abriste desde WhatsApp, tocá los tres puntitos ⋮ y &ldquo;Abrir en Chrome&rdquo;.
      </li>
      <li>
        Tocá el menú <strong>⋮</strong> (arriba a la derecha).
      </li>
      <li>
        Elegí <strong>Instalar app</strong> o <strong>Agregar a la pantalla principal</strong>.
      </li>
    </ol>
  );
}

/**
 * Invitación a instalar la app. En el Inicio se puede cerrar ("Ahora no");
 * en el perfil queda siempre, salvo que ya esté instalada.
 */
export function InstalarApp({ cerrable = false }: { cerrable?: boolean }) {
  const estado = useSyncExternalStore(suscribirInstalacion, estadoInstalacion, () => "instalada" as const);
  const oculto = useSyncExternalStore(suscribirOculto, leerOculto, () => true);
  const idTitulo = useId();
  if (estado === "instalada" || (cerrable && oculto)) return null;

  return (
    <section className="mt-6 rounded-2xl border border-linea bg-hoja p-4" aria-labelledby={idTitulo}>
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/iconos/icono-192.png" alt="" width={48} height={48} className="size-12 rounded-xl" />
        <div className="min-w-0 flex-1">
          <h2 id={idTitulo} className="font-display text-2xl leading-none font-bold">
            Tené Juntadas como app
          </h2>
          <p className="mt-1 text-sm text-apagado">Con su ícono en el celular y sin la barra del navegador.</p>
        </div>
      </div>
      <Instrucciones estado={estado} />
      {cerrable && (
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(CLAVE_OCULTO, "1");
            } catch {}
            window.dispatchEvent(new Event(EVENTO_OCULTO));
          }}
          className="mt-2 min-h-10 w-full text-sm font-semibold text-apagado"
        >
          Ahora no (está siempre en Vos)
        </button>
      )}
    </section>
  );
}

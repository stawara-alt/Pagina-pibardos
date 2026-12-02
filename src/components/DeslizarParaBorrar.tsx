"use client";

import { useEffect, useRef, useState, useTransition } from "react";

const ANCHO = 88; // lo que se corre la fila para mostrar el tachito
const ABRIR_DESDE = 40; // si se soltó más allá de esto, queda abierta

/**
 * Fila que se desliza a la izquierda y deja ver un tachito (como en Mail).
 * Primer toque al tachito: pregunta "¿Borrar?". Segundo toque: borra.
 * Con teclado: al llegar con Tab al tachito, la fila se abre sola.
 */
export function DeslizarParaBorrar({
  children,
  etiqueta,
  alBorrar,
}: {
  children: React.ReactNode;
  /** Para lectores de pantalla: "Borrar juntada cancelada: …" */
  etiqueta: string;
  alBorrar: () => Promise<{ error?: string }>;
}) {
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const inicio = useRef<{ x: number; y: number; base: number; horizontal: boolean | null } | null>(null);
  const seMovio = useRef(false);
  const abierta = desplazamiento <= -ANCHO / 2;

  // "¿Borrar?" vuelve a ser tachito si no se confirma enseguida
  useEffect(() => {
    if (!confirmar) return;
    const t = setTimeout(() => setConfirmar(false), 3500);
    return () => clearTimeout(t);
  }, [confirmar]);

  function cerrar() {
    setDesplazamiento(0);
    setConfirmar(false);
  }

  return (
    <div className="relative overflow-hidden">
      {/* Escondido mientras la fila está cerrada (si no, asoma en las esquinas redondeadas) */}
      <div
        className={`absolute inset-y-0 right-0 flex ${desplazamiento === 0 ? "opacity-0 focus-within:opacity-100" : ""}`}
        style={{ width: confirmar ? ANCHO + 40 : ANCHO }}
      >
        <button
          type="button"
          aria-label={confirmar ? `Confirmar: ${etiqueta}` : etiqueta}
          disabled={pendiente}
          onFocus={() => setDesplazamiento(-ANCHO)}
          onBlur={() => !confirmar && cerrar()}
          onClick={() => {
            if (!confirmar) {
              setConfirmar(true);
              setDesplazamiento(-(ANCHO + 40));
              return;
            }
            setError(null);
            startTransition(async () => {
              const r = await alBorrar();
              if (r.error) {
                setError(r.error);
                cerrar();
              }
            });
          }}
          className="flex flex-1 items-center justify-center gap-1.5 bg-novoy font-bold text-white focus-visible:outline-offset-[-4px]"
        >
          {pendiente ? (
            "Borrando…"
          ) : confirmar ? (
            "¿Borrar?"
          ) : (
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
            </svg>
          )}
        </button>
      </div>

      <div
        className={`relative bg-hoja ${arrastrando ? "" : "transition-transform duration-200 ease-out motion-reduce:transition-none"}`}
        style={{ transform: `translateX(${desplazamiento}px)`, touchAction: "pan-y" }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          inicio.current = { x: e.clientX, y: e.clientY, base: desplazamiento, horizontal: null };
          seMovio.current = false;
        }}
        onPointerMove={(e) => {
          const i = inicio.current;
          if (!i) return;
          const dx = e.clientX - i.x;
          const dy = e.clientY - i.y;
          // Decide una sola vez si el gesto es horizontal (deslizar) o vertical (scroll)
          if (i.horizontal === null) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            i.horizontal = Math.abs(dx) > Math.abs(dy);
            if (i.horizontal) {
              setArrastrando(true);
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }
          }
          if (!i.horizontal) return;
          seMovio.current = true;
          setDesplazamiento(Math.max(-(ANCHO + 24), Math.min(0, i.base + dx)));
        }}
        onPointerUp={() => {
          const i = inicio.current;
          inicio.current = null;
          setArrastrando(false);
          if (!i?.horizontal) return;
          if (desplazamiento < -ABRIR_DESDE) setDesplazamiento(-ANCHO);
          else cerrar();
        }}
        onPointerCancel={() => {
          inicio.current = null;
          setArrastrando(false);
          if (!abierta) cerrar();
        }}
        // Con mouse, que no arrastre el link como si fuera a soltarlo en otro lado
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // Si se estaba deslizando, o la fila está abierta, el toque no abre la juntada: cierra la fila
          if (seMovio.current || desplazamiento !== 0) {
            e.preventDefault();
            e.stopPropagation();
            if (!seMovio.current) cerrar();
            seMovio.current = false;
          }
        }}
      >
        {children}
      </div>
      {error && (
        <p role="alert" className="bg-novoy-50 px-4 py-2 text-sm font-semibold text-novoy">
          {error}
        </p>
      )}
    </div>
  );
}

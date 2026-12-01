"use client";

import { useCallback, useEffect, useId, useState, useSyncExternalStore, useTransition } from "react";
import { cambiarDeGrupo, iniciarSesion } from "@/app/acciones/sesion";
import { Avatar } from "@/components/Avatar";
import { nombreCorto } from "@/lib/tipos";

type Persona = { id: string; nombre: string; apodo: string | null; color: string; foto_version: number | null };

const CLAVE_ULTIMO = "pib_ultimo_usuario";

function leerUltimo(): string | null {
  try {
    return localStorage.getItem(CLAVE_ULTIMO);
  } catch {
    return null;
  }
}
const sinSuscripcion = () => () => {};

export function FormLogin({
  personas,
  next,
  grupo,
  codigo,
}: {
  personas: Persona[];
  next: string;
  grupo: string;
  codigo: string;
}) {
  // Si ya entraste antes desde este celular, te preselecciona.
  const ultimoId = useSyncExternalStore(sinSuscripcion, leerUltimo, () => null);
  // undefined = todavía no eligió nadie a mano: se usa el recordado
  const [elegidaAMano, setElegida] = useState<Persona | null | undefined>(undefined);
  const elegida = elegidaAMano === undefined ? (personas.find((p) => p.id === ultimoId) ?? null) : elegidaAMano;
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const idAyuda = useId();

  const enviar = useCallback(
    (pinCompleto: string) => {
      if (!elegida) return;
      startTransition(async () => {
        // Se recuerda antes de enviar: si el PIN es correcto, la acción redirige y no vuelve acá.
        try {
          localStorage.setItem(CLAVE_ULTIMO, elegida.id);
        } catch {}
        const r = await iniciarSesion(elegida.id, pinCompleto, next);
        if (r?.error) {
          setError(r.error);
          setPin("");
        }
      });
    },
    [elegida, next],
  );

  const tocar = useCallback(
    (d: string) => {
      if (pendiente || pin.length >= 4) return;
      setError(null);
      const nuevo = pin + d;
      setPin(nuevo);
      if (nuevo.length === 4) enviar(nuevo);
    },
    [enviar, pendiente, pin],
  );

  const borrar = useCallback(() => setPin((p) => p.slice(0, -1)), []);

  // Teclado físico (compu)
  useEffect(() => {
    if (!elegida) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) tocar(e.key);
      else if (e.key === "Backspace") borrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [elegida, tocar, borrar]);

  if (!elegida) {
    return (
      <>
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-xl font-bold text-tinta">{grupo}</p>
          <form action={cambiarDeGrupo}>
            <button type="submit" className="min-h-10 text-sm font-semibold text-apagado hover:text-tinta">
              No es mi grupo
            </button>
          </form>
        </div>
        <h1 className="mt-1 mb-6 font-display text-5xl leading-[0.9] font-extrabold">¿Quién sos?</h1>
        {personas.length === 0 && <p className="text-apagado">Todavía no hay nadie en el grupo {codigo}.</p>}
        <ul className="grid grid-cols-2 gap-2.5">
          {personas.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setElegida(p);
                  setPin("");
                  setError(null);
                }}
                aria-label={`Soy ${nombreCorto(p)}`}
                className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-linea bg-hoja px-3 text-left font-bold hover:border-tinta"
              >
                <Avatar persona={p} />
                <span className="truncate">{nombreCorto(p)}</span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center">
      <Avatar persona={elegida} tamanio="xl" />
      <h1 className="mt-3 font-display text-4xl font-extrabold">{nombreCorto(elegida)}</h1>
      <button
        type="button"
        onClick={() => {
          setElegida(null);
          setPin("");
          setError(null);
        }}
        className="mt-1 min-h-10 text-sm font-semibold text-tinta"
      >
        No soy yo
      </button>

      <p id={idAyuda} className="mt-6 text-apagado">
        Tu PIN de 4 números
      </p>
      <div className="mt-3 flex gap-4" aria-live="polite" aria-describedby={idAyuda}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`size-4 rounded-full border-2 ${
              i < pin.length ? "border-tinta bg-tinta" : "border-apagado/50 bg-transparent"
            }`}
          />
        ))}
        <span className="sr-only">{pin.length} de 4 números</span>
      </div>

      <div className="mt-4 min-h-12 px-2 text-center text-sm font-semibold text-novoy" role="alert">
        {pendiente ? <span className="text-apagado">Entrando…</span> : error}
      </div>

      <div className="mt-2 grid w-full max-w-72 grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <TeclaPin key={d} onClick={() => tocar(d)} disabled={pendiente}>
            {d}
          </TeclaPin>
        ))}
        <span />
        <TeclaPin onClick={() => tocar("0")} disabled={pendiente}>
          0
        </TeclaPin>
        <button
          type="button"
          onClick={borrar}
          disabled={pendiente || pin.length === 0}
          aria-label="Borrar"
          className="flex h-16 items-center justify-center rounded-2xl text-apagado disabled:opacity-30"
        >
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
            <path d="M9 5h11v14H9l-6-7z" strokeLinejoin="round" />
            <path d="m12 9.5 5 5m0-5-5 5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <p className="mt-6 text-center text-xs text-apagado">¿Te olvidaste el PIN? Pedile al admin que te lo cambie.</p>
    </div>
  );
}

function TeclaPin({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="h-16 rounded-2xl border border-linea bg-hoja font-display text-3xl font-bold active:bg-tinta-50 disabled:opacity-50"
    >
      {children}
    </button>
  );
}

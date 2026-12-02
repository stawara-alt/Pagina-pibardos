"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState, useSyncExternalStore, useTransition } from "react";
import { cambiarDeGrupo, iniciarSesion } from "@/app/acciones/sesion";
import { Avatar } from "@/components/Avatar";
import { clasesBoton } from "@/components/ui";
import { linkWhatsApp } from "@/lib/whatsapp/mensajes";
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
  pendientes,
  admins,
  base,
  next,
  grupo,
  codigo,
}: {
  personas: Persona[];
  pendientes: Persona[];
  admins: string[];
  base: string;
  next: string;
  grupo: string;
  codigo: string;
}) {
  // Si ya entraste antes desde este celular, te preselecciona.
  const ultimoId = useSyncExternalStore(sinSuscripcion, leerUltimo, () => null);
  // undefined = todavía no eligió nadie a mano: se usa el recordado
  const [elegidaAMano, setElegida] = useState<Persona | null | undefined>(undefined);
  const elegida =
    elegidaAMano === undefined ? (personas.find((p) => p.id === ultimoId) ?? pendientes.find((p) => p.id === ultimoId) ?? null) : elegidaAMano;
  const esperando = !!elegida && pendientes.some((p) => p.id === elegida.id);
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
    if (!elegida || esperando) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) tocar(e.key);
      else if (e.key === "Backspace") borrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [elegida, esperando, tocar, borrar]);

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
        {pendientes.length > 0 && (
          <>
            <p className="mt-5 mb-2 text-sm font-semibold text-apagado">Esperando que un admin los apruebe</p>
            <ul className="grid grid-cols-2 gap-2.5">
              {pendientes.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setElegida(p)}
                    aria-label={`Soy ${nombreCorto(p)} (pedido pendiente)`}
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-dashed border-linea px-3 text-left font-semibold text-apagado hover:border-tinta"
                  >
                    <Avatar persona={p} tamanio="sm" className="opacity-60" />
                    <span className="truncate">{nombreCorto(p)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-6 rounded-2xl border border-linea bg-hoja p-4 text-center">
          <p className="text-sm text-apagado">¿No estás en la lista?</p>
          <Link href="/login/unirme" className={`${clasesBoton.secundario} mt-2 w-full`}>
            Pedir entrar a {grupo}
          </Link>
        </div>
      </>
    );
  }

  if (esperando) {
    const aviso = `¡Hola! Soy ${nombreCorto(elegida)}: pedí entrar a ${grupo} en Juntadas. ¿Me aprobás? Se hace acá: ${base}/admin`;
    return (
      <div className="flex flex-1 flex-col items-center text-center">
        <Avatar persona={elegida} tamanio="xl" />
        <h1 className="mt-3 font-display text-4xl font-extrabold">{nombreCorto(elegida)}</h1>
        <button type="button" onClick={() => setElegida(null)} className="mt-1 min-h-10 text-sm font-semibold text-tinta">
          No soy yo
        </button>
        <p className="mt-6 rounded-2xl border border-talvez/40 bg-talvez-50 px-4 py-3 font-semibold">
          Tu pedido para entrar está esperando que un admin lo apruebe. Cuando te aprueben, entrás con el PIN que elegiste.
        </p>
        <a href={linkWhatsApp(aviso)} target="_blank" rel="noopener noreferrer" className={`${clasesBoton.whatsapp} mt-4 w-full`}>
          Avisarle a un admin por WhatsApp
        </a>
      </div>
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
      <PinOlvidado persona={elegida} personas={personas} admins={admins} base={base} grupo={grupo} />
    </div>
  );
}

/** "Me olvidé el PIN": un admin del grupo le pone uno nuevo desde su celular. */
function PinOlvidado({
  persona,
  personas,
  admins,
  base,
  grupo,
}: {
  persona: Persona;
  personas: Persona[];
  admins: string[];
  base: string;
  grupo: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const otrosAdmins = personas.filter((p) => admins.includes(p.id) && p.id !== persona.id);
  const nombres = otrosAdmins.map(nombreCorto);
  const quien = nombres.length === 0 ? "" : nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} o ${nombres.at(-1)}`;
  const mensaje =
    `¡Hola! Soy ${nombreCorto(persona)} y me olvidé el PIN de Juntadas (${grupo}). ¿Me ponés uno nuevo?\n` +
    `Me ponés uno acá: ${base}/admin/personas/${persona.id}?pin=olvidado`;

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="mt-6 min-h-11 text-sm font-semibold text-tinta">
        Me olvidé el PIN
      </button>
    );
  }
  return (
    <div className="mt-6 w-full rounded-2xl border border-linea bg-hoja p-4 text-sm" role="region" aria-label="Me olvidé el PIN">
      {otrosAdmins.length > 0 ? (
        <>
          <p>
            Pedíselo a <strong>{quien}</strong> ({otrosAdmins.length === 1 ? "es admin" : "son admins"}): te pone un PIN nuevo desde su
            celular en un minuto, y con eso entrás.
          </p>
          <a
            href={linkWhatsApp(mensaje)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${clasesBoton.whatsapp} mt-3 w-full`}
          >
            Pedírselo por WhatsApp
          </a>
          <p className="mt-2 text-xs text-apagado">Se abre WhatsApp con el mensaje armado: elegí el chat de {quien} y mandalo.</p>
        </>
      ) : (
        <p>
          Sos el único admin del grupo, así que nadie te lo puede cambiar desde la app. Pedile ayuda a quien armó la página: lo
          resetea desde la base de datos (está explicado en la guía, en &ldquo;Si el admin se olvida su PIN&rdquo;).
        </p>
      )}
      <p className="mt-3 text-xs text-apagado">Si pusiste mal el PIN 5 veces, se bloquea 15 minutos. Con el PIN nuevo se desbloquea.</p>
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

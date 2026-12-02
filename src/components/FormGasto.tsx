"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { guardarGastoAccion } from "@/app/acciones/cuentas";
import type { EstadoForm } from "./FormConAccion";
import { Avatar } from "./Avatar";
import { Etiqueta, Mensaje, clasesBoton } from "./ui";
import { formatearPesos, parsearMonto, repartirIgual } from "@/lib/cuentas";
import { nombreCorto, type Usuario } from "@/lib/tipos";

export type OpcionEvento = {
  id: string;
  etiqueta: string;
  fecha: string;
  participantes: string[];
};

export type ValoresGasto = {
  id?: string;
  descripcion: string;
  monto: string;
  pagado_por: string;
  fecha: string;
  event_id: string | null;
  participantes: string[];
  modo: "iguales" | "montos";
  partes: Record<string, string>;
};

export function FormGasto({
  valores,
  personas,
  eventos,
  volver,
  textoBoton,
}: {
  valores: ValoresGasto;
  personas: Usuario[];
  eventos: OpcionEvento[];
  volver: string;
  textoBoton: string;
}) {
  const [estado, enviar, pendiente] = useActionState<EstadoForm, FormData>(
    guardarGastoAccion,
    null,
  );
  const prefijo = useId();
  const id = (n: string) => `${prefijo}-${n}`;

  const [monto, setMonto] = useState(valores.monto);
  const [modo, setModo] = useState(valores.modo);
  const [eventoId, setEventoId] = useState(valores.event_id ?? "");
  const [fecha, setFecha] = useState(valores.fecha);
  const [marcados, setMarcados] = useState<string[]>(valores.participantes);
  const [partes, setPartes] = useState<Record<string, string>>(valores.partes);

  const total = parsearMonto(monto);
  const elegidos = personas.filter((p) => marcados.includes(p.id));

  const resumen = (() => {
    if (!total.ok || elegidos.length === 0) return null;
    if (modo === "iguales") {
      const cada = repartirIgual(
        total.centavos,
        elegidos.map((p) => p.id),
      );
      const max = cada[0].monto;
      const min = cada[cada.length - 1].monto;
      return {
        tipo: "ok" as const,
        texto: `${formatearPesos(max)} cada uno${min !== max ? ` (a algunos, ${formatearPesos(min)})` : ""}`,
      };
    }
    let suma = 0;
    for (const p of elegidos) {
      const t = (partes[p.id] ?? "").trim();
      if (t === "") continue;
      const r = parsearMonto(t);
      if (r.ok) suma += r.centavos;
    }
    const dif = total.centavos - suma;
    if (dif === 0) return { tipo: "ok" as const, texto: "Da justo." };
    if (dif > 0)
      return {
        tipo: "falta" as const,
        texto: `Faltan ${formatearPesos(dif)} por repartir.`,
      };
    return {
      tipo: "falta" as const,
      texto: `Te pasaste por ${formatearPesos(-dif)}.`,
    };
  })();

  function elegirEvento(nuevo: string) {
    setEventoId(nuevo);
    const ev = eventos.find((e) => e.id === nuevo);
    if (!ev) return;
    setFecha(ev.fecha);
    const activos = new Set(personas.map((p) => p.id));
    const lista = ev.participantes.filter((u) => activos.has(u));
    if (lista.length) setMarcados(lista);
  }

  function alternar(uid: string) {
    setMarcados((m) =>
      m.includes(uid) ? m.filter((x) => x !== uid) : [...m, uid],
    );
  }

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => enviar(fd));
      }}
      className="space-y-6"
    >
      {valores.id && <input type="hidden" name="id" value={valores.id} />}
      <input type="hidden" name="volver" value={volver} />

      <div>
        <Etiqueta htmlFor={id("descripcion")}>Qué se pagó</Etiqueta>
        <input
          id={id("descripcion")}
          name="descripcion"
          required
          maxLength={60}
          defaultValue={valores.descripcion}
          placeholder="Pizzas, birra, nafta, el Airbnb…"
          className="campo"
          autoComplete="off"
        />
      </div>

      <div>
        <Etiqueta htmlFor={id("monto")}>Cuánto</Etiqueta>
        <div className="flex items-center gap-2">
          <span
            className="font-display text-3xl font-bold text-apagado"
            aria-hidden
          >
            $
          </span>
          <input
            id={id("monto")}
            name="monto"
            required
            inputMode="decimal"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="0"
            className="campo font-display text-3xl font-bold tracking-wide"
            autoComplete="off"
          />
        </div>
        {monto.trim() !== "" && !total.ok && (
          <p className="mt-1 text-sm font-semibold text-novoy">{total.error}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Etiqueta htmlFor={id("pagado_por")}>Pagó</Etiqueta>
          <select
            id={id("pagado_por")}
            name="pagado_por"
            defaultValue={valores.pagado_por}
            className="campo"
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {nombreCorto(p)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Etiqueta htmlFor={id("fecha")}>Fecha</Etiqueta>
          <input
            id={id("fecha")}
            name="fecha"
            type="date"
            required
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="campo"
          />
        </div>
      </div>

      <div>
        <Etiqueta
          htmlFor={id("event_id")}
          ayuda="Si es de una juntada, se marcan solos los que fueron."
        >
          De qué juntada
        </Etiqueta>
        <select
          id={id("event_id")}
          name="event_id"
          value={eventoId}
          onChange={(e) => elegirEvento(e.target.value)}
          className="campo"
        >
          <option value="">Ninguna en particular</option>
          {eventos.map((e) => (
            <option key={e.id} value={e.id}>
              {e.etiqueta}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-1.5 flex w-full items-baseline justify-between text-sm font-bold">
          Entre quiénes
          <span className="flex gap-3 font-semibold">
            <button
              type="button"
              className="min-h-10 text-tinta"
              onClick={() => setMarcados(personas.map((p) => p.id))}
            >
              Todos
            </button>
            <button
              type="button"
              className="min-h-10 text-tinta"
              onClick={() => setMarcados([])}
            >
              Nadie
            </button>
          </span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {personas.map((p) => (
            <label
              key={p.id}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-linea bg-hoja py-1 pr-3.5 pl-1 font-semibold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
            >
              <input
                type="checkbox"
                name="participantes"
                value={p.id}
                checked={marcados.includes(p.id)}
                onChange={() => alternar(p.id)}
                className="sr-only"
              />
              <Avatar persona={p} tamanio="sm" />
              {nombreCorto(p)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Cómo se divide</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["iguales", "Partes iguales"],
              ["montos", "Cada uno distinto"],
            ] as const
          ).map(([valor, textoOpcion]) => (
            <label
              key={valor}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-linea bg-hoja px-3 text-center font-bold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
            >
              <input
                type="radio"
                name="modo"
                value={valor}
                checked={modo === valor}
                onChange={() => setModo(valor)}
                className="sr-only"
              />
              {textoOpcion}
            </label>
          ))}
        </div>

        {modo === "montos" && elegidos.length > 0 && (
          <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea bg-hoja">
            {elegidos.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                <Avatar persona={p} tamanio="sm" />
                <label
                  htmlFor={id(`parte-${p.id}`)}
                  className="flex-1 font-semibold"
                >
                  {nombreCorto(p)}
                </label>
                <span className="text-apagado" aria-hidden>
                  $
                </span>
                <div className="w-32 shrink-0">
                  <input
                    id={id(`parte-${p.id}`)}
                    name={`parte_${p.id}`}
                    inputMode="decimal"
                    value={partes[p.id] ?? ""}
                    onChange={(e) =>
                      setPartes((x) => ({ ...x, [p.id]: e.target.value }))
                    }
                    placeholder="0"
                    className="campo text-right"
                    autoComplete="off"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        {resumen && (
          <p
            aria-live="polite"
            className={`mt-3 rounded-xl px-4 py-3 text-sm font-bold ${
              resumen.tipo === "ok"
                ? "bg-tinta-50 text-tinta-oscura"
                : "bg-talvez-50 text-texto"
            }`}
          >
            {modo === "iguales" ? `Entre ${elegidos.length}: ` : ""}
            {resumen.texto}
          </p>
        )}
      </fieldset>

      {estado?.error && <Mensaje tipo="error">{estado.error}</Mensaje>}
      <button
        type="submit"
        disabled={pendiente}
        className={`${clasesBoton.primario} w-full`}
      >
        {pendiente ? "Guardando…" : textoBoton}
      </button>
    </form>
  );
}

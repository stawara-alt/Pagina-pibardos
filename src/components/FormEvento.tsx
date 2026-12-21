"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { guardarEvento, type EstadoForm } from "@/app/acciones/eventos";
import { Avatar } from "./Avatar";
import { Etiqueta, Mensaje, clasesBoton } from "./ui";
import { nombreCorto, type TipoEvento, type Usuario } from "@/lib/tipos";

export type ValoresEvento = {
  id?: string;
  tipo: TipoEvento;
  anfitrion_id: string | null;
  /** Salidas: quién organiza, si hay previa y a qué hora van al boliche ("HH:MM") */
  organizador_id: string | null;
  hay_previa: boolean;
  hora_boliche: string | null;
  subtipo: string | null;
  titulo: string | null;
  lugar: string | null;
  fecha: string;
  hora: string;
  fecha_fin: string | null;
  usa_qr: boolean;
  notas: string | null;
  invitados: string[];
  cumpleaneros: string[];
};

const TIPOS: {
  valor: TipoEvento;
  texto: string;
  emoji: string;
  ayuda: string;
}[] = [
  { valor: "casa", texto: "En casa", emoji: "🏠", ayuda: "Alguien pone casa" },
  {
    valor: "cena",
    texto: "Cena afuera",
    emoji: "🍽️",
    ayuda: "Resto, bar o donde sea",
  },
  { valor: "salida", texto: "Salida", emoji: "🪩", ayuda: "Previa y boliche" },
  {
    valor: "especial",
    texto: "Especial",
    emoji: "🎉",
    ayuda: "Viaje, recital, partido…",
  },
];

const SUBTIPOS = ["viaje", "escapada", "recital", "partido", "otro"];

function ChipsPersonas({ nombre, personas, marcadas }: { nombre: string; personas: Usuario[]; marcadas: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {personas.map((p) => (
        <label
          key={p.id}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-linea bg-hoja py-1 pr-3.5 pl-1 font-semibold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
        >
          <input type="checkbox" name={nombre} value={p.id} defaultChecked={marcadas.includes(p.id)} className="sr-only" />
          <Avatar persona={p} tamanio="sm" />
          {nombreCorto(p)}
        </label>
      ))}
    </div>
  );
}

export function FormEvento({
  valores,
  personas,
  textoBoton,
}: {
  valores: ValoresEvento;
  personas: Usuario[];
  textoBoton: string;
}) {
  const [estado, enviar, pendiente] = useActionState<EstadoForm, FormData>(guardarEvento, null);
  const prefijo = useId();
  const id = (n: string) => `${prefijo}-${n}`;
  const [tipo, setTipo] = useState<TipoEvento>(valores.tipo);
  const [hayPrevia, setHayPrevia] = useState(valores.hay_previa);
  const salida = tipo === "salida";
  const conPrevia = salida && hayPrevia;
  const [fecha, setFecha] = useState(valores.fecha);
  // "AAAA-MM-DD" de hoy en Buenos Aires
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  const yaPaso = !valores.id && fecha < hoy;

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

      <fieldset>
        <legend className="mb-2 text-sm font-bold">¿Qué es?</legend>
        <div className="grid grid-cols-2 gap-2">
          {TIPOS.map((t) => (
            <label
              key={t.valor}
              className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-linea bg-hoja px-1 py-3 text-center has-checked:border-tinta has-checked:bg-tinta-50 has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
            >
              <input
                type="radio"
                name="tipo"
                value={t.valor}
                checked={tipo === t.valor}
                onChange={() => setTipo(t.valor)}
                className="sr-only"
              />
              <span className="text-2xl" aria-hidden>
                {t.emoji}
              </span>
              <span className="mt-1 text-sm leading-tight font-bold">{t.texto}</span>
              <span className="mt-0.5 text-[0.7rem] leading-tight text-apagado">{t.ayuda}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {tipo === "casa" && (
        <div>
          <Etiqueta htmlFor={id("anfitrion_id")}>¿Quién pone casa?</Etiqueta>
          <select
            id={id("anfitrion_id")}
            name="anfitrion_id"
            defaultValue={valores.anfitrion_id ?? ""}
            className="campo"
            required
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {nombreCorto(p)}
              </option>
            ))}
          </select>
        </div>
      )}

      {salida && (
        <>
          <div>
            <Etiqueta htmlFor={id("organizador_id")} ayuda="El que arma la salida. Si va, suma puntos de organizador.">
              ¿Quién organiza?
            </Etiqueta>
            <select
              id={id("organizador_id")}
              name="organizador_id"
              defaultValue={valores.organizador_id ?? ""}
              className="campo"
              required
            >
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {nombreCorto(p)}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border border-linea bg-hoja p-3">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                name="hay_previa"
                checked={hayPrevia}
                onChange={(e) => setHayPrevia(e.target.checked)}
                className="size-5 accent-tinta"
              />
              <span className="font-bold">Hay previa en lo de alguien</span>
            </label>
            {hayPrevia && (
              <div className="mt-3">
                <Etiqueta
                  htmlFor={id("anfitrion_id")}
                  ayuda="El que pone casa para la previa: suma como anfitrión y muestra el QR."
                >
                  ¿En lo de quién?
                </Etiqueta>
                <select
                  id={id("anfitrion_id")}
                  name="anfitrion_id"
                  defaultValue={valores.anfitrion_id ?? ""}
                  className="campo"
                  required
                >
                  {personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {nombreCorto(p)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </>
      )}

      {tipo === "especial" && (
        <div>
          <Etiqueta htmlFor={id("subtipo")} ayuda="Si ponés “viaje” o “escapada”, ir suma 30 en la tabla.">
            ¿De qué se trata?
          </Etiqueta>
          <input
            id={id("subtipo")}
            name="subtipo"
            list={id("subtipos")}
            defaultValue={valores.subtipo ?? ""}
            placeholder="salida, viaje, recital, partido…"
            className="campo"
            maxLength={30}
            autoComplete="off"
          />
          <datalist id={id("subtipos")}>
            {SUBTIPOS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
      )}

      <div>
        <Etiqueta htmlFor={id("titulo")} ayuda="Opcional. Si lo dejás vacío se arma solo, por ejemplo “Juntada en lo de Juan”.">
          Título
        </Etiqueta>
        <input
          id={id("titulo")}
          name="titulo"
          defaultValue={valores.titulo ?? ""}
          className="campo"
          maxLength={60}
          autoComplete="off"
        />
      </div>

      <div>
        <Etiqueta
          htmlFor={id("lugar")}
          ayuda={
            tipo === "casa"
              ? "Opcional: la dirección, por si alguien no la sabe."
              : salida
                ? "Si todavía no saben, dejalo vacío."
                : undefined
          }
        >
          {tipo === "cena" ? "¿Dónde?" : salida ? "¿A qué boliche?" : "Lugar"}
        </Etiqueta>
        <input
          id={id("lugar")}
          name="lugar"
          defaultValue={valores.lugar ?? ""}
          className="campo"
          maxLength={80}
          required={tipo === "cena"}
          autoComplete="off"
        />
      </div>

      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <div>
          <Etiqueta htmlFor={id("fecha")}>Día</Etiqueta>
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
        <div>
          <Etiqueta htmlFor={id("hora")}>
            {tipo === "casa" ? "Llegada" : conPrevia ? "Previa" : salida ? "Boliche" : "Hora"}
          </Etiqueta>
          <input id={id("hora")} name="hora" type="time" required defaultValue={valores.hora} className="campo" />
        </div>
      </div>

      {conPrevia && (
        <div>
          <Etiqueta
            htmlFor={id("hora_boliche")}
            ayuda="Opcional. Si es pasada la medianoche, cuenta como el día siguiente. El que llega directo al boliche se mide contra esta hora."
          >
            Hora del boliche
          </Etiqueta>
          <input
            id={id("hora_boliche")}
            name="hora_boliche"
            type="time"
            defaultValue={valores.hora_boliche ?? ""}
            className="campo w-32"
          />
        </div>
      )}

      {yaPaso && (
        <p className="rounded-xl border border-linea bg-tinta-50 px-4 py-3 text-sm font-semibold text-tinta-oscura">
          Esa fecha ya pasó: se carga como una juntada pasada. Después de crearla marcás quién fue (sin QR).
        </p>
      )}

      {tipo === "especial" && (
        <>
          <div>
            <Etiqueta htmlFor={id("fecha_fin")} ayuda="Solo si dura varios días, como un viaje.">
              Hasta el día
            </Etiqueta>
            <input id={id("fecha_fin")} name="fecha_fin" type="date" defaultValue={valores.fecha_fin ?? ""} className="campo" />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-linea bg-hoja p-3">
            <input type="checkbox" name="usa_qr" defaultChecked={valores.usa_qr} className="mt-1 size-5 accent-tinta" />
            <span>
              <span className="block font-bold">Registrar llegadas con QR</span>
              <span className="block text-sm text-apagado">Si no, solo se anota quién fue y quién no (ideal para viajes).</span>
            </span>
          </label>
        </>
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-bold">¿Se festeja algún cumple?</legend>
        <p className="mb-2 text-xs text-apagado">Tocá a quién. Si nadie, dejalo así. Ir a un cumple suma 30 en la tabla.</p>
        <ChipsPersonas nombre="cumpleaneros" personas={personas} marcadas={valores.cumpleaneros} />
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-bold">Invitados</legend>
        <p className="mb-2 text-xs text-apagado">
          Por defecto, todos. {salida ? "El organizador, el de la previa" : "El anfitrión"} y los cumpleañeros siempre quedan
          invitados.
        </p>
        <ChipsPersonas nombre="invitados" personas={personas} marcadas={valores.invitados} />
      </fieldset>

      <div>
        <Etiqueta htmlFor={id("notas")} ayuda="Opcional: qué llevar, si hay que poner plata, etc.">
          Notas
        </Etiqueta>
        <textarea id={id("notas")} name="notas" rows={3} maxLength={300} defaultValue={valores.notas ?? ""} className="campo" />
      </div>

      {estado?.error && <Mensaje tipo="error">{estado.error}</Mensaje>}
      <button type="submit" disabled={pendiente} className={`${clasesBoton.primario} w-full`}>
        {pendiente ? "Guardando…" : yaPaso ? "Crear y marcar quién fue" : textoBoton}
      </button>
    </form>
  );
}

import { AYUDA_TELEFONO } from "@/lib/telefono";
import { COLORES, MESES, partesCumple } from "@/lib/validacion";
import { Etiqueta } from "./ui";

type Valores = {
  nombre?: string;
  apodo?: string | null;
  color?: string;
  emoji?: string | null;
  telefono?: string | null;
  cumple?: string | null;
};

/** Campos comunes para crear o editar una persona (sin JS: inputs nativos). */
export function CamposPersona({ valores = {}, conPin = false }: { valores?: Valores; conPin?: boolean }) {
  const colorActual = valores.color ?? COLORES[0].hex;
  const cumple = partesCumple(valores.cumple);
  return (
    <>
      <div>
        <Etiqueta htmlFor="nombre">Nombre</Etiqueta>
        <input id="nombre" name="nombre" required maxLength={40} defaultValue={valores.nombre ?? ""} className="campo" autoComplete="off" />
      </div>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <div>
          <Etiqueta htmlFor="apodo">Apodo</Etiqueta>
          <input id="apodo" name="apodo" maxLength={20} defaultValue={valores.apodo ?? ""} className="campo" autoComplete="off" />
        </div>
        <div>
          <Etiqueta htmlFor="emoji">Emoji</Etiqueta>
          <input id="emoji" name="emoji" maxLength={8} defaultValue={valores.emoji ?? ""} className="campo text-center text-xl" autoComplete="off" />
        </div>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Color</legend>
        <div className="grid grid-cols-6 gap-2">
          {COLORES.map((c) => (
            <label
              key={c.hex}
              className="flex aspect-square cursor-pointer items-center justify-center rounded-full ring-tinta ring-offset-2 has-checked:ring-3 has-focus-visible:ring-3"
              style={{ backgroundColor: c.hex }}
              title={c.nombre}
            >
              <input type="radio" name="color" value={c.hex} defaultChecked={c.hex.toLowerCase() === colorActual.toLowerCase()} className="sr-only" />
              <span className="sr-only">{c.nombre}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Etiqueta htmlFor="telefono" ayuda={AYUDA_TELEFONO}>
          WhatsApp
        </Etiqueta>
        <input id="telefono" name="telefono" inputMode="tel" defaultValue={valores.telefono ?? ""} className="campo" autoComplete="off" />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Cumpleaños</legend>
        <div className="grid grid-cols-[6.5rem_1fr] gap-3">
          <select name="cumple_dia" aria-label="Día del cumpleaños" defaultValue={cumple?.dia ?? ""} className="campo">
            <option value="">Día</option>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          <select name="cumple_mes" aria-label="Mes del cumpleaños" defaultValue={cumple?.mes ?? ""} className="campo">
            <option value="">Mes</option>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      {conPin && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Etiqueta htmlFor="pin">PIN</Etiqueta>
            <input id="pin" name="pin" required inputMode="numeric" pattern="\d{4}" maxLength={4} type="password" className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
          </div>
          <div>
            <Etiqueta htmlFor="pin2">Repetí el PIN</Etiqueta>
            <input id="pin2" name="pin2" required inputMode="numeric" pattern="\d{4}" maxLength={4} type="password" className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
          </div>
        </div>
      )}
    </>
  );
}

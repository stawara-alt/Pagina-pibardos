import { useId } from "react";
import { Etiqueta } from "./ui";

/**
 * PIN para un perfil nuevo de alguien que ya tiene sesión: por defecto, el mismo
 * PIN que ya usa. Si elige "otro", aparecen los campos (sin JS: con CSS).
 */
export function CampoPinVinculado() {
  const p = useId();
  return (
    <fieldset className="group space-y-3">
      <legend className="mb-1.5 text-sm font-bold">PIN</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["mismo", "El mismo que uso"],
            ["otro", "Elegir otro"],
          ] as const
        ).map(([valor, texto]) => (
          <label
            key={valor}
            className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-linea bg-hoja px-3 text-center font-bold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
          >
            <input type="radio" name="pin_modo" value={valor} defaultChecked={valor === "mismo"} className={`sr-only ${valor === "otro" ? "pin-otro" : ""}`} />
            {texto}
          </label>
        ))}
      </div>
      <div className="hidden grid-cols-2 gap-3 group-has-[.pin-otro:checked]:grid">
        <div>
          <Etiqueta htmlFor={`${p}-pin`}>PIN nuevo</Etiqueta>
          <input id={`${p}-pin`} name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="new-password" className="campo text-center tracking-[0.5em]" />
        </div>
        <div>
          <Etiqueta htmlFor={`${p}-pin2`}>Repetilo</Etiqueta>
          <input id={`${p}-pin2`} name="pin2" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="new-password" className="campo text-center tracking-[0.5em]" />
        </div>
      </div>
    </fieldset>
  );
}

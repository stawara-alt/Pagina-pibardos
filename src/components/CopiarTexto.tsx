"use client";

import { useState } from "react";

/** Botón chico para copiar un alias o un CBU. */
export function CopiarTexto({ texto, etiqueta = "Copiar" }: { texto: string; etiqueta?: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        } catch {
          // Sin permiso para el portapapeles: queda el texto a la vista para copiarlo a mano
        }
      }}
      className="inline-flex min-h-10 items-center rounded-lg border border-linea bg-hoja px-3 text-sm font-bold text-tinta hover:border-tinta"
    >
      <span aria-live="polite">{copiado ? "Copiado" : etiqueta}</span>
    </button>
  );
}

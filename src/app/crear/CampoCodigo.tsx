"use client";

import { useEffect, useState } from "react";
import { Etiqueta } from "@/components/ui";
import { sugerirCodigo } from "@/lib/codigo-grupo";

/** Código para entrar al grupo. Se sugiere a partir del nombre hasta que lo escribas a mano. */
export function CampoCodigo() {
  const [codigo, setCodigo] = useState("");
  const [tocado, setTocado] = useState(false);

  useEffect(() => {
    const nombre = document.getElementById("crear-nombre_grupo") as HTMLInputElement | null;
    if (!nombre) return;
    const alCambiar = () => {
      if (!tocado) setCodigo(sugerirCodigo(nombre.value));
    };
    nombre.addEventListener("input", alCambiar);
    return () => nombre.removeEventListener("input", alCambiar);
  }, [tocado]);

  return (
    <div>
      <Etiqueta htmlFor="crear-codigo" ayuda="Lo escriben tus amigos para entrar. De 2 a 12 letras o números, por ejemplo TS.">
        Código para entrar
      </Etiqueta>
      <input
        id="crear-codigo"
        name="codigo"
        required
        minLength={2}
        maxLength={12}
        value={codigo}
        onChange={(e) => {
          setTocado(true);
          setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
        }}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        className="campo w-48 font-display text-2xl font-extrabold tracking-[0.15em]"
      />
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { iniciales, urlFoto } from "./Avatar";

const LADO = 320; // la foto se guarda cuadrada de 320×320
const CALIDAD = 0.85;

/** Recorta al centro en cuadrado y achica. Devuelve un data URL JPEG (≈20–40 KB). */
async function prepararFoto(archivo: File): Promise<string> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode(); // los navegadores actuales ya aplican la rotación de la cámara
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - lado) / 2;
    const sy = (img.naturalHeight - lado) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = LADO;
    canvas.height = LADO;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("sin canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, lado, lado, 0, 0, LADO, LADO);
    return canvas.toDataURL("image/jpeg", CALIDAD);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function SelectorFoto({
  persona,
}: {
  persona: { id?: string; nombre?: string; apodo?: string | null; color?: string; foto_version?: number | null };
}) {
  const input = useRef<HTMLInputElement>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [quitar, setQuitar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const actual =
    persona.id && persona.foto_version !== null && persona.foto_version !== undefined && !quitar
      ? urlFoto(persona.id, persona.foto_version)
      : null;
  const mostrar = nueva ?? actual;

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold">Foto</legend>
      <div className="flex items-center gap-4">
        <span
          className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full text-2xl font-bold text-white"
          style={{ backgroundColor: persona.color ?? "#1f3fa6" }}
        >
          {mostrar ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local
            <img src={mostrar} alt="Vista previa de la foto" className="size-full object-cover" />
          ) : (
            iniciales({ nombre: persona.nombre || "?", apodo: persona.apodo ?? null })
          )}
        </span>
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={procesando}
            className="min-h-11 rounded-xl border border-linea bg-hoja px-4 font-bold hover:border-tinta disabled:opacity-50"
          >
            {procesando ? "Preparando…" : mostrar ? "Cambiar foto" : "Elegir foto"}
          </button>
          {mostrar && (
            <button
              type="button"
              onClick={() => {
                setNueva(null);
                setQuitar(true);
                setError(null);
                if (input.current) input.current.value = "";
              }}
              className="min-h-9 text-sm font-semibold text-novoy"
            >
              Sacar foto
            </button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Elegir foto"
        onChange={async (ev) => {
          const archivo = ev.target.files?.[0];
          if (!archivo) return;
          setError(null);
          setProcesando(true);
          try {
            setNueva(await prepararFoto(archivo));
            setQuitar(false);
          } catch {
            setError("No pude leer esa imagen. Probá con otra (JPG o PNG).");
          } finally {
            setProcesando(false);
          }
        }}
      />
      {/* Lo que viaja al servidor: la foto ya achicada (no el archivo original) */}
      {nueva && <input type="hidden" name="foto_data" value={nueva} />}
      {quitar && !nueva && <input type="hidden" name="foto_quitar" value="1" />}
      {error && <p className="mt-2 text-sm font-semibold text-novoy">{error}</p>}
      <p className="mt-2 text-xs text-apagado">Se recorta cuadrada y se achica antes de subirla.</p>
    </fieldset>
  );
}

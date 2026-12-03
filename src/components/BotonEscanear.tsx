import Link from "next/link";
import { clasesBoton } from "./ui";

/** "Escanear QR": abre la cámara adentro de la app para marcar la llegada. */
export function BotonEscanear({ eventoId, className = "" }: { eventoId: string; className?: string }) {
  return (
    <Link href={`/escanear?evento=${eventoId}`} className={`${clasesBoton.primario} w-full gap-2 ${className}`}>
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8" />
      </svg>
      Escanear QR
    </Link>
  );
}

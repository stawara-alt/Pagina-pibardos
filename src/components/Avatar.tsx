import { nombreCorto } from "@/lib/tipos";

type Persona = { nombre: string; apodo: string | null; color: string; emoji: string | null };

const TAMANIOS = {
  sm: "size-7 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-xl",
  xl: "size-20 text-3xl",
} as const;

function iniciales(p: Persona): string {
  const base = nombreCorto(p).trim();
  const partes = base.split(/\s+/);
  if (partes.length > 1) return (partes[0][0] + partes[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export function Avatar({
  persona,
  tamanio = "md",
  className = "",
}: {
  persona: Persona;
  tamanio?: keyof typeof TAMANIOS;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none ${TAMANIOS[tamanio]} ${className}`}
      style={{ backgroundColor: persona.color }}
    >
      {persona.emoji ? <span className="leading-none">{persona.emoji}</span> : iniciales(persona)}
    </span>
  );
}

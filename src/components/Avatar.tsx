import { nombreCorto } from "@/lib/tipos";

export type PersonaAvatar = {
  id?: string;
  nombre: string;
  apodo: string | null;
  color: string;
  /** Versión de la foto, o null si no tiene. */
  foto_version?: number | null;
};

const TAMANIOS = {
  sm: "size-7 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-xl",
  xl: "size-20 text-3xl",
} as const;

export function iniciales(p: Pick<PersonaAvatar, "nombre" | "apodo">): string {
  const base = nombreCorto(p).trim();
  const partes = base.split(/\s+/);
  if (partes.length > 1) return (partes[0][0] + partes[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

/** La URL cambia con cada foto nueva, así el navegador puede guardarla en caché para siempre. */
export function urlFoto(id: string, version: number): string {
  return `/api/fotos/${id}?v=${version}`;
}

export function Avatar({
  persona,
  tamanio = "md",
  className = "",
}: {
  persona: PersonaAvatar;
  tamanio?: keyof typeof TAMANIOS;
  className?: string;
}) {
  const tieneFoto = persona.id && persona.foto_version !== null && persona.foto_version !== undefined;
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white select-none ${TAMANIOS[tamanio]} ${className}`}
      style={{ backgroundColor: persona.color }}
    >
      {tieneFoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto chica servida desde la base, sin optimizador
        <img src={urlFoto(persona.id!, persona.foto_version!)} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
      ) : (
        iniciales(persona)
      )}
    </span>
  );
}

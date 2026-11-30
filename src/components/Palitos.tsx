// Conteo dibujado como los tantos del truco: grupos de cuatro palitos
// cruzados por un quinto. Es el sello visual de la app.

const ALTO = 22;
const PASO = 6; // separación entre palitos
const ANCHO_GRUPO = PASO * 4 + 8;

// Pequeñas variaciones fijas para que parezca hecho a mano (siempre igual en servidor y cliente).
const TEMBLOR = [0.6, -0.8, 0.3, -0.4, 0.9, -0.2, 0.5, -0.7];

export function Palitos({
  n,
  color = "currentColor",
  max = 25,
  className = "",
  etiqueta,
}: {
  n: number;
  color?: string;
  max?: number;
  className?: string;
  etiqueta?: string;
}) {
  const visibles = Math.max(0, Math.min(n, max));
  const grupos = Math.ceil(visibles / 5);
  const ancho = Math.max(grupos * ANCHO_GRUPO, 1);
  const trazos: React.ReactNode[] = [];

  for (let g = 0; g < grupos; g++) {
    const x0 = g * ANCHO_GRUPO + 3;
    const enGrupo = Math.min(5, visibles - g * 5);
    for (let i = 0; i < Math.min(4, enGrupo); i++) {
      const t = TEMBLOR[(g * 5 + i) % TEMBLOR.length];
      const x = x0 + i * PASO;
      trazos.push(
        <line key={`${g}-${i}`} x1={x + t} y1={3} x2={x - t} y2={ALTO - 3} />,
      );
    }
    if (enGrupo === 5) {
      trazos.push(
        <line key={`${g}-x`} x1={x0 - 3} y1={ALTO - 6} x2={x0 + PASO * 3 + 3} y2={6} />,
      );
    }
  }

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <svg
        width={ancho}
        height={ALTO}
        viewBox={`0 0 ${ancho} ${ALTO}`}
        role="img"
        aria-label={etiqueta ?? String(n)}
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      >
        {trazos}
      </svg>
      {n > max && <span className="text-sm font-bold">+{n - max}</span>}
    </span>
  );
}

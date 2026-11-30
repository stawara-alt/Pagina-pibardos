import type { CambioRsvp } from "./tipos";

/**
 * Personas que pasaron de "voy" a "no voy" dentro de las `horas` previas a la hora citada.
 * (Si después volvieron a cambiar a "voy", no cuenta.)
 */
export function bajadasDeUltimoMomento(historial: CambioRsvp[], horaCitada: Date, horas: number): Set<string> {
  const limite = horaCitada.getTime() - horas * 3600_000;
  const ultimoCambio = new Map<string, CambioRsvp>();
  const bajadas = new Set<string>();
  for (const c of [...historial].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    ultimoCambio.set(c.user_id, c);
    if (c.de === "voy" && c.a === "no_voy" && c.at.getTime() >= limite && c.at.getTime() <= horaCitada.getTime()) {
      bajadas.add(c.user_id);
    }
  }
  for (const id of bajadas) {
    if (ultimoCambio.get(id)?.a === "voy") bajadas.delete(id);
  }
  return bajadas;
}

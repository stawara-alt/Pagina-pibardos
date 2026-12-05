/** Qué decir cuando el PIN no anduvo. */
export function mensajeErrorPin(r: { motivo: string; minutos?: number; restantes?: number }): string {
  if (r.motivo === "bloqueado") return `Demasiados intentos. Probá de nuevo en ${r.minutos} min o pedile a un admin que te cambie el PIN.`;
  if (r.motivo === "pin_incorrecto") {
    return r.restantes === 1
      ? "PIN incorrecto. Te queda 1 intento antes de que se bloquee 15 min."
      : `PIN incorrecto. Te quedan ${r.restantes} intentos.`;
  }
  return "No encontramos ese perfil.";
}

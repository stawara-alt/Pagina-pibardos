/** Evita redirecciones a otros sitios: solo rutas internas que empiecen con "/". */
export function rutaSegura(next: string | null | undefined, porDefecto = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return porDefecto;
  if (next.startsWith("/login") || next.startsWith("/setup") || next.startsWith("/crear") || next.startsWith("/g/")) {
    return porDefecto;
  }
  return next;
}

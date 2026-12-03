// Sin dependencias de Node: lo usa el escáner de la app, en el celular.

/**
 * Lo que leyó el escáner de la app → a dónde ir (/e/{id}/scan?t=…), o null si no es
 * un QR de llegada de Juntadas. Se ignora el dominio: así anda igual en la app
 * instalada, en la página y en las versiones de prueba.
 */
export function rutaDeQR(texto: string): string | null {
  let url: URL;
  try {
    url = new URL(texto.trim(), "https://juntadas.local");
  } catch {
    return null;
  }
  const m = /^\/e\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/scan$/i.exec(url.pathname);
  const t = url.searchParams.get("t");
  if (!m || !t || !/^[A-Za-z0-9_-]{8,64}$/.test(t)) return null;
  return `/e/${m[1].toLowerCase()}/scan?t=${t}`;
}

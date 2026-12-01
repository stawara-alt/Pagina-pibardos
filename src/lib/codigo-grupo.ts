/** Código para entrar a un grupo: 2 a 12 letras o números, sin importar mayúsculas. */
export function normalizarCodigo(entrada: string | null | undefined): string | null {
  const c = (entrada ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{2,12}$/.test(c) ? c : null;
}

/** Sugerencia a partir del nombre: "Los Pibardos" → "LP". */
export function sugerirCodigo(nombre: string): string {
  const palabras = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  if (palabras.length >= 2) return palabras.map((p) => p[0]).join("").slice(0, 6);
  return (palabras[0] ?? "").slice(0, 6);
}

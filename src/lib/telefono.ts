// Teléfonos argentinos en el formato que usa wa.me:
// 549 + característica (sin 0) + número (sin 15). Siempre 13 dígitos.
// Ej: 11 15 2345-6789 (CABA) → 5491123456789

export const AYUDA_TELEFONO =
  "Formato: 549 + característica sin el 0 + número sin el 15. Ej: 5491123456789";

export type ResultadoTelefono = { ok: true; telefono: string | null } | { ok: false; error: string };

export function normalizarTelefono(entrada: string | null | undefined): ResultadoTelefono {
  const crudo = (entrada ?? "").trim();
  if (crudo === "") return { ok: true, telefono: null };

  let d = crudo.replace(/\D/g, "");

  if (d.startsWith("00")) d = d.slice(2); // 0054...
  if (d.startsWith("549") && d.length === 13) return { ok: true, telefono: d };
  if (d.startsWith("54") && d.length === 12) return { ok: true, telefono: "549" + d.slice(2) };
  if (d.startsWith("0") && d.length === 11) return { ok: true, telefono: "549" + d.slice(1) };
  if (d.length === 10 && !d.startsWith("0")) return { ok: true, telefono: "549" + d };

  return { ok: false, error: `No reconozco ese número. ${AYUDA_TELEFONO}` };
}

/** 5491123456789 → "11 2345-6789"; otras características: "351 555-1234" aprox. (solo para mostrar) */
export function mostrarTelefono(telefono: string): string {
  const resto = telefono.replace(/^549/, "");
  if (resto.startsWith("11")) return `11 ${resto.slice(2, 6)}-${resto.slice(6)}`;
  return `${resto.slice(0, -4)}-${resto.slice(-4)}`;
}

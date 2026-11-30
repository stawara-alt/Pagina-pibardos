import type { TipoEvento } from "@/lib/tipos";

export const VISTAS = [
  { clave: "tabla", texto: "Tabla" },
  { clave: "premios", texto: "Premios" },
  { clave: "personas", texto: "Por persona" },
  { clave: "graficos", texto: "Gráficos" },
  { clave: "cumples", texto: "Cumples" },
] as const;

export type Vista = (typeof VISTAS)[number]["clave"];

export const TIPOS: { valor: TipoEvento | null; texto: string }[] = [
  { valor: null, texto: "Todo" },
  { valor: "casa", texto: "En casa" },
  { valor: "cena", texto: "Cenas" },
  { valor: "especial", texto: "Especiales" },
];

export type Filtros = { vista: Vista; anio: number; anioActual: number; tipo: TipoEvento | null; quien?: string | null };

/** Arma el link manteniendo los filtros y cambiando lo indicado. */
export function enlace(f: Filtros, cambios: Partial<Filtros>): string {
  const n = { ...f, ...cambios };
  const p = new URLSearchParams();
  if (n.vista !== "tabla") p.set("ver", n.vista);
  if (n.anio !== n.anioActual) p.set("anio", String(n.anio));
  if (n.tipo) p.set("tipo", n.tipo);
  if (n.vista === "personas" && n.quien) p.set("quien", n.quien);
  const q = p.toString();
  return q ? `/estadisticas?${q}` : "/estadisticas";
}

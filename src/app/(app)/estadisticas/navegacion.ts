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
  { valor: "salida", texto: "Salidas" },
  { valor: "especial", texto: "Especiales" },
];

export const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/**
 * Qué juntadas se cuentan:
 *   "2026"      un año
 *   "2026-11"   un mes
 *   "todo"      histórico (desde la primera)
 *   "reinicio"  desde que un admin reinició el conteo
 */
export type Periodo =
  | { clave: string; tipo: "anio"; anio: number }
  | { clave: string; tipo: "mes"; anio: number; mes: number }
  | { clave: "todo"; tipo: "historico" }
  | { clave: "reinicio"; tipo: "reinicio" };

export function periodoAnio(anio: number): Periodo {
  return { clave: String(anio), tipo: "anio", anio };
}

export function periodoMes(anio: number, mes: number): Periodo {
  return { clave: `${anio}-${String(mes).padStart(2, "0")}`, tipo: "mes", anio, mes };
}

/** Lee el período de la URL. Si no viene o no sirve, el de por defecto. */
export function leerPeriodo(texto: string | null | undefined, porDefecto: Periodo, hayReinicio: boolean): Periodo {
  const t = (texto ?? "").trim();
  if (t === "todo") return { clave: "todo", tipo: "historico" };
  if (t === "reinicio") return hayReinicio ? { clave: "reinicio", tipo: "reinicio" } : porDefecto;
  let m = /^(\d{4})$/.exec(t);
  if (m && Number(m[1]) >= 2000 && Number(m[1]) <= 2100) return periodoAnio(Number(m[1]));
  m = /^(\d{4})-(\d{2})$/.exec(t);
  if (m && Number(m[1]) >= 2000 && Number(m[1]) <= 2100 && Number(m[2]) >= 1 && Number(m[2]) <= 12) {
    return periodoMes(Number(m[1]), Number(m[2]));
  }
  return porDefecto;
}

/** Año que corresponde al período (para los cumples y los meses): el actual si es histórico o desde el reinicio. */
export function anioDelPeriodo(p: Periodo, anioActual: number): number {
  return p.tipo === "anio" || p.tipo === "mes" ? p.anio : anioActual;
}

export type Filtros = {
  vista: Vista;
  periodo: Periodo;
  /** Clave del período por defecto (no se pone en la URL). */
  porDefecto: string;
  tipo: TipoEvento | null;
  quien?: string | null;
};

type Cambios = { vista?: Vista; periodo?: string; tipo?: TipoEvento | null; quien?: string | null };

/** Arma el link manteniendo los filtros y cambiando lo indicado. */
export function enlace(f: Filtros, cambios: Cambios): string {
  const n = { vista: f.vista, periodo: f.periodo.clave, tipo: f.tipo, quien: f.quien, ...cambios };
  const p = new URLSearchParams();
  if (n.vista !== "tabla") p.set("ver", n.vista);
  if (n.periodo !== f.porDefecto) p.set("periodo", n.periodo);
  if (n.tipo) p.set("tipo", n.tipo);
  if (n.vista === "personas" && n.quien) p.set("quien", n.quien);
  const q = p.toString();
  return q ? `/estadisticas?${q}` : "/estadisticas";
}

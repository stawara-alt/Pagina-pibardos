import { z } from "zod";
import { normalizarTelefono } from "./telefono";

export const COLORES = [
  { hex: "#1F3FA6", nombre: "Birome" },
  { hex: "#C8283A", nombre: "Rojo" },
  { hex: "#0F7B53", nombre: "Verde" },
  { hex: "#A86500", nombre: "Ocre" },
  { hex: "#6D28D9", nombre: "Violeta" },
  { hex: "#0E7490", nombre: "Petróleo" },
  { hex: "#BE185D", nombre: "Fucsia" },
  { hex: "#4D7C0F", nombre: "Oliva" },
  { hex: "#9A3412", nombre: "Ladrillo" },
  { hex: "#334155", nombre: "Pizarra" },
  { hex: "#0369A1", nombre: "Celeste" },
  { hex: "#854D0E", nombre: "Marrón" },
] as const;

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((s) => (s === "" ? null : s))
    .nullable()
    .default(null);

export const esquemaPin = z.string().regex(/^\d{4}$/, "El PIN tiene que ser de 4 números");

export const esquemaDatosUsuario = z.object({
  nombre: z.string().trim().min(1, "Poné el nombre").max(40, "Máximo 40 caracteres"),
  apodo: textoOpcional(20),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Elegí un color"),
  emoji: textoOpcional(8),
  telefono: z
    .string()
    .nullable()
    .default(null)
    .transform((t, ctx) => {
      const r = normalizarTelefono(t);
      if (!r.ok) {
        ctx.addIssue({ code: "custom", message: r.error });
        return z.NEVER;
      }
      return r.telefono;
    }),
  cumple_dia: z.string().nullable().default(null),
  cumple_mes: z.string().nullable().default(null),
}).transform((d, ctx) => {
  const r = armarCumple(d.cumple_dia, d.cumple_mes);
  if (!r.ok) {
    ctx.addIssue({ code: "custom", message: r.error });
    return z.NEVER;
  }
  return { nombre: d.nombre, apodo: d.apodo, color: d.color, emoji: d.emoji, telefono: d.telefono, cumple: r.cumple };
});

export const CAMPOS_PERSONA = ["nombre", "apodo", "color", "emoji", "telefono", "cumple_dia", "cumple_mes"];

export const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
const DIAS_POR_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// El cumpleaños se repite todos los años: solo importan día y mes.
// En la base se guarda con el año 2000 (bisiesto, así entra el 29/2).
export const ANIO_CUMPLE = 2000;

export function armarCumple(
  dia: string | null | undefined,
  mes: string | null | undefined,
): { ok: true; cumple: string | null } | { ok: false; error: string } {
  const d = (dia ?? "").trim();
  const m = (mes ?? "").trim();
  if (d === "" && m === "") return { ok: true, cumple: null };
  if (d === "" || m === "") return { ok: false, error: "Completá el día y el mes del cumpleaños." };
  const nd = Number(d);
  const nm = Number(m);
  if (!Number.isInteger(nm) || nm < 1 || nm > 12) return { ok: false, error: "Mes de cumpleaños inválido." };
  if (!Number.isInteger(nd) || nd < 1 || nd > DIAS_POR_MES[nm - 1]) {
    return { ok: false, error: `${MESES[nm - 1][0].toUpperCase()}${MESES[nm - 1].slice(1)} no tiene día ${d}.` };
  }
  return { ok: true, cumple: `${ANIO_CUMPLE}-${String(nm).padStart(2, "0")}-${String(nd).padStart(2, "0")}` };
}

/** "2000-12-03" → { dia: 3, mes: 12 } */
export function partesCumple(cumple: string | null | undefined): { dia: number; mes: number } | null {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(cumple ?? "");
  return m ? { dia: Number(m[2]), mes: Number(m[1]) } : null;
}

/** "2000-12-03" → "3 de diciembre" */
export function cumpleLegible(cumple: string): string {
  const p = partesCumple(cumple);
  return p ? `${p.dia} de ${MESES[p.mes - 1]}` : "";
}

/** Lee un FormData como objeto plano (los campos vacíos quedan como "" y los ausentes como null). */
export function leerForm(fd: FormData, campos: string[]): Record<string, string | null> {
  const r: Record<string, string | null> = {};
  for (const c of campos) {
    const v = fd.get(c);
    r[c] = typeof v === "string" ? v : null;
  }
  return r;
}

export function primerError(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Revisá los datos";
}

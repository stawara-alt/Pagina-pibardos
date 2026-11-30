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
  cumple: z
    .string()
    .nullable()
    .default(null)
    .transform((s) => (s ? s.trim() : ""))
    .refine((s) => s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s), "Fecha de cumpleaños inválida")
    .transform((s) => (s === "" ? null : s)),
});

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

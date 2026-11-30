// Lee la foto que manda el formulario (ya achicada en el celular) y la valida.

const MAX_BYTES = 400 * 1024;

export type FotoDelForm =
  | { accion: "nada" }
  | { accion: "quitar" }
  | { accion: "poner"; bytes: Buffer; tipo: "image/jpeg" | "image/webp" | "image/png" }
  | { accion: "error"; error: string };

function tipoPorBytes(b: Buffer): "image/jpeg" | "image/webp" | "image/png" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (b.length > 8 && b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return "image/png";
  return null;
}

export function leerFotoDelForm(fd: FormData): FotoDelForm {
  if (fd.get("foto_quitar") === "1") return { accion: "quitar" };
  const dato = fd.get("foto_data");
  if (typeof dato !== "string" || dato === "") return { accion: "nada" };

  const m = /^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(dato);
  if (!m) return { accion: "error", error: "La foto no tiene un formato válido. Probá con otra." };
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > MAX_BYTES) return { accion: "error", error: "La foto es muy pesada. Probá con otra." };
  const tipo = tipoPorBytes(bytes);
  if (!tipo) return { accion: "error", error: "Eso no parece una foto. Probá con otra." };
  return { accion: "poner", bytes, tipo };
}

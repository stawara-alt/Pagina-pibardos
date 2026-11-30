import { describe, expect, it } from "vitest";
import { leerFotoDelForm } from "./foto";

const form = (campos: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
};
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64");

describe("leerFotoDelForm", () => {
  it("sin foto no hace nada", () => {
    expect(leerFotoDelForm(form({}))).toEqual({ accion: "nada" });
  });

  it("quitar", () => {
    expect(leerFotoDelForm(form({ foto_quitar: "1" }))).toEqual({ accion: "quitar" });
  });

  it("acepta un JPEG en base64", () => {
    const r = leerFotoDelForm(form({ foto_data: `data:image/jpeg;base64,${jpeg}` }));
    expect(r.accion).toBe("poner");
    if (r.accion === "poner") expect(r.tipo).toBe("image/jpeg");
  });

  it("rechaza lo que no es imagen aunque diga que sí", () => {
    const falso = Buffer.from("<script>alert(1)</script>").toString("base64");
    expect(leerFotoDelForm(form({ foto_data: `data:image/jpeg;base64,${falso}` })).accion).toBe("error");
    expect(leerFotoDelForm(form({ foto_data: "data:text/html;base64,AAAA" })).accion).toBe("error");
  });

  it("rechaza fotos muy pesadas", () => {
    const grande = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500 * 1024)]).toString("base64");
    expect(leerFotoDelForm(form({ foto_data: `data:image/jpeg;base64,${grande}` })).accion).toBe("error");
  });
});

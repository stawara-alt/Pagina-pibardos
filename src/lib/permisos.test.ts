import { describe, expect, it } from "vitest";
import { motivoNoResponder, puedeGestionarEvento, puedeResponder } from "./permisos";

const evento = { creado_por: "creador", anfitrion_id: "anfitrion" };

describe("puedeGestionarEvento", () => {
  it("creador, anfitrión y admin sí; el resto no", () => {
    expect(puedeGestionarEvento(evento, { id: "creador", rol: "normal" })).toBe(true);
    expect(puedeGestionarEvento(evento, { id: "anfitrion", rol: "normal" })).toBe(true);
    expect(puedeGestionarEvento(evento, { id: "otro", rol: "admin" })).toBe(true);
    expect(puedeGestionarEvento(evento, { id: "otro", rol: "normal" })).toBe(false);
  });
  it("en una salida, también el organizador", () => {
    const salida = { ...evento, organizador_id: "orga" };
    expect(puedeGestionarEvento(salida, { id: "orga", rol: "normal" })).toBe(true);
    expect(puedeGestionarEvento(salida, { id: "otro", rol: "normal" })).toBe(false);
  });
});

describe("puedeResponder", () => {
  const hora_citada = new Date("2026-12-13T00:30:00Z");
  const antes = new Date("2026-12-13T00:29:00Z");
  const justo = new Date("2026-12-13T00:30:00Z");

  it("hasta la hora citada", () => {
    expect(puedeResponder({ estado: "programado", hora_citada }, true, antes)).toBe(true);
    expect(puedeResponder({ estado: "programado", hora_citada }, true, justo)).toBe(false);
  });

  it("no si no estás invitado o el evento se canceló", () => {
    expect(puedeResponder({ estado: "programado", hora_citada }, false, antes)).toBe(false);
    expect(puedeResponder({ estado: "cancelado", hora_citada }, true, antes)).toBe(false);
    expect(motivoNoResponder({ estado: "cancelado", hora_citada }, true, antes)).toBe("Se canceló.");
  });
});

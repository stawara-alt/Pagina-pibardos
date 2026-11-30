import { describe, expect, it } from "vitest";
import { bajadasDeUltimoMomento } from "./rsvp";
import { desdeInputs } from "./time";
import type { CambioRsvp } from "./tipos";

const citada = desdeInputs("2026-12-11", "21:30");
const a = (fecha: string, hora: string) => desdeInputs(fecha, hora);

describe("bajadasDeUltimoMomento", () => {
  it("detecta voy → no voy dentro de la ventana (cruzando la medianoche hacia atrás no importa)", () => {
    const h: CambioRsvp[] = [
      { user_id: "tomi", de: null, a: "voy", at: a("2026-12-09", "10:00") },
      { user_id: "tomi", de: "voy", a: "no_voy", at: a("2026-12-11", "19:00") },
      { user_id: "nico", de: null, a: "voy", at: a("2026-12-09", "10:00") },
      { user_id: "nico", de: "voy", a: "no_voy", at: a("2026-12-10", "12:00") }, // con tiempo
    ];
    expect([...bajadasDeUltimoMomento(h, citada, 6)]).toEqual(["tomi"]);
  });

  it("si después volvió a poner voy, no cuenta", () => {
    const h: CambioRsvp[] = [
      { user_id: "lu", de: "voy", a: "no_voy", at: a("2026-12-11", "20:00") },
      { user_id: "lu", de: "no_voy", a: "voy", at: a("2026-12-11", "20:30") },
    ];
    expect(bajadasDeUltimoMomento(h, citada, 6).size).toBe(0);
  });

  it("voy → tal vez no es bajarse", () => {
    const h: CambioRsvp[] = [{ user_id: "cami", de: "voy", a: "tal_vez", at: a("2026-12-11", "20:00") }];
    expect(bajadasDeUltimoMomento(h, citada, 6).size).toBe(0);
  });
});

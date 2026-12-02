import { describe, expect, it } from "vitest";
import { desdeInputs } from "../time";
import { PUNTOS, PUNTOS_POR_DEFECTO, leerPuntos, normalizarPuntos, puntosTardanza, sonDeFabrica, tablaGeneral } from "./puntos";
import type { ConfigReglas, EventoCalculo } from "./reglas";

const config: ConfigReglas = { tolerancia_min: 10, umbral_salida_min: 15, horas_ultimo_momento: 6 };
const h = (fecha: string, hora: string) => desdeInputs(fecha, hora);

function evento(id: string, fecha: string, extra: Partial<EventoCalculo>): EventoCalculo {
  const citada = h(fecha, "21:30");
  return {
    id,
    tipo: "casa",
    hora_citada: citada,
    hora_pinche: new Date(citada.getTime() + 5 * 3600_000),
    usa_qr: true,
    anfitrion_id: null,
    creado_por: "x",
    invitaciones: [],
    asistencias: [],
    historial: [],
    ...extra,
  };
}
const llego = (user_id: string, citada: Date, min: number) => ({
  user_id,
  llegada: new Date(citada.getTime() + min * 60_000),
  salida: null,
  salida_automatica: true,
});

describe("puntosTardanza", () => {
  it("-1 cada 15 min pasada la tolerancia, con tope -5", () => {
    expect(puntosTardanza(10, 10)).toBe(0);
    expect(puntosTardanza(11, 10)).toBe(-1);
    expect(puntosTardanza(25, 10)).toBe(-1);
    expect(puntosTardanza(26, 10)).toBe(-2);
    expect(puntosTardanza(300, 10)).toBe(-5);
  });
});

describe("tablaGeneral", () => {
  const c1 = h("2026-11-07", "21:30");
  const c2 = h("2026-11-21", "21:30");
  const e1 = evento("e1", "2026-11-07", {
    anfitrion_id: "juan",
    creado_por: "juan",
    invitaciones: [
      { user_id: "juan", rsvp: "voy" },
      { user_id: "tomi", rsvp: "voy" },
      { user_id: "sofi", rsvp: "voy" },
    ],
    asistencias: [llego("tomi", c1, 50), llego("sofi", c1, 0)],
  });
  const e2 = evento("e2", "2026-11-21", {
    anfitrion_id: "sofi",
    creado_por: "sofi",
    invitaciones: [
      { user_id: "juan", rsvp: "voy" },
      { user_id: "tomi", rsvp: "voy" },
      { user_id: "sofi", rsvp: "voy" },
    ],
    asistencias: [llego("juan", c2, 30)], // Juan llega 30 min tarde; Tomi dijo que iba y no fue
  });

  it("suma puntos por concepto", () => {
    const { filas } = tablaGeneral([e1, e2], config);
    const juan = filas.find((f) => f.userId === "juan")!;
    // e1: anfitrión (10 + 10). e2: fue (10) + dijo que iba y fue (2) + 30 min tarde (-2) + apagó la luz (3)
    expect(juan.puntos).toBe(10 + PUNTOS.casa + 10 + PUNTOS.cumplio - 2 + PUNTOS.apagoLaLuz);
    const tomi = filas.find((f) => f.userId === "tomi")!;
    // e1: fue (10) + cumplió (2) + 50 min tarde (-3) + apagó la luz (3). e2: plantón (-8)
    expect(tomi.puntos).toBe(10 + 2 - 3 + 3 - 8);
    expect(tomi.conceptos.planton).toEqual({ veces: 1, puntos: -8 });
    expect(tomi.tardanzaPromedio).toBe(50);
    expect(tomi.invitado).toBe(2);
    expect(tomi.fue).toBe(1);
  });

  it("ordena, asigna posiciones y calcula el movimiento con la última juntada", () => {
    const { filas, ultimoEventoId } = tablaGeneral([e2, e1], config); // el orden de entrada no importa
    expect(ultimoEventoId).toBe("e2");
    expect(filas.map((f) => f.userId)).toEqual(["sofi", "juan", "tomi"]);
    // Antes de e2: juan 20, sofi 19, tomi 12. Después: sofi 39, juan 33, tomi 4
    expect(filas.find((f) => f.userId === "sofi")!.cambio).toBe(1);
    expect(filas.find((f) => f.userId === "juan")!.cambio).toBe(-1);
    expect(filas.find((f) => f.userId === "tomi")!.cambio).toBe(0);
    expect(filas.find((f) => f.userId === "tomi")!.ultima).toBe(-8);
  });

  it("ir sin confirmar suma menos que confirmar e ir, y decir que no y aparecer no da extra", () => {
    const e = evento("e", "2026-11-07", {
      usa_qr: false,
      hora_pinche: null,
      invitaciones: [
        { user_id: "confirmo", rsvp: "voy" },
        { user_id: "sin_responder", rsvp: null },
        { user_id: "dijo_que_no", rsvp: "no_voy" },
      ],
      asistencias: ["confirmo", "sin_responder", "dijo_que_no"].map((user_id) => ({
        user_id,
        llegada: null,
        salida: null,
        salida_automatica: false,
      })),
    });
    const pts = Object.fromEntries(tablaGeneral([e], config).filas.map((f) => [f.userId, f.puntos]));
    expect(pts).toEqual({ confirmo: 12, dijo_que_no: 10, sin_responder: 8 });
  });

  it("cumpleaños y viajes valen 30 por ir (también para el cumpleañero), sin sumarse entre sí", () => {
    const sinQr = { usa_qr: false, hora_pinche: null };
    const fue = (user_id: string) => ({ user_id, llegada: null, salida: null, salida_automatica: false });
    const cumple = evento("cumple", "2026-03-14", {
      ...sinQr,
      cumpleaneros: ["juan"],
      invitaciones: [{ user_id: "juan", rsvp: null }, { user_id: "tomi", rsvp: null }],
      asistencias: [fue("juan"), fue("tomi")],
    });
    const viaje = evento("viaje", "2026-02-20", {
      ...sinQr,
      tipo: "especial",
      subtipo: "Escapada a Tigre",
      invitaciones: [{ user_id: "tomi", rsvp: null }],
      asistencias: [fue("tomi")],
    });
    const viajeDeCumple = evento("viaje-cumple", "2026-05-01", {
      ...sinQr,
      tipo: "especial",
      subtipo: "viaje",
      cumpleaneros: ["sofi"],
      invitaciones: [{ user_id: "sofi", rsvp: null }],
      asistencias: [fue("sofi")],
    });
    const recital = evento("recital", "2026-06-01", {
      ...sinQr,
      tipo: "especial",
      subtipo: "recital",
      invitaciones: [{ user_id: "lu", rsvp: null }],
      asistencias: [fue("lu")],
    });
    const filas = new Map(tablaGeneral([cumple, viaje, viajeDeCumple, recital], config).filas.map((f) => [f.userId, f]));
    // Sin responder resta 2 en todos los casos
    expect(filas.get("juan")!.conceptos.cumple).toEqual({ veces: 1, puntos: 30 });
    expect(filas.get("juan")!.puntos).toBe(30 - 2);
    expect(filas.get("tomi")!.conceptos.viaje).toEqual({ veces: 1, puntos: 30 });
    expect(filas.get("tomi")!.puntos).toBe(30 - 2 + 30 - 2);
    expect(filas.get("sofi")!.puntos).toBe(30 - 2);
    expect(filas.get("lu")!.conceptos.asistencia).toEqual({ veces: 1, puntos: 10 });
  });

  it("empates comparten el puesto", () => {
    const e = evento("e", "2026-11-07", {
      invitaciones: [
        { user_id: "a", rsvp: "voy" },
        { user_id: "b", rsvp: "voy" },
        { user_id: "c", rsvp: null },
      ],
      asistencias: [llego("a", c1, 0), llego("b", c1, 3)],
    });
    const { filas } = tablaGeneral([e], config);
    expect(filas.map((f) => [f.userId, f.posicion, f.cambio])).toEqual([
      ["a", 1, null],
      ["b", 1, null],
      ["c", 3, null],
    ]);
  });

  it("sin eventos, tabla vacía", () => {
    expect(tablaGeneral([], config)).toEqual({ filas: [], ultimoEventoId: null });
  });
});

describe("puntos propios del grupo", () => {
  it("sin nada guardado son los de fábrica; lo que falta o está mal también", () => {
    expect(normalizarPuntos(null)).toEqual(PUNTOS_POR_DEFECTO);
    const p = normalizarPuntos({ casa: 5, asistencia: "mucho", planton: 1000, tardePorBloque: 3, topeTarde: -10 });
    expect(p.casa).toBe(5);
    expect(p.asistencia).toBe(PUNTOS_POR_DEFECTO.asistencia);
    expect(p.planton).toBe(PUNTOS_POR_DEFECTO.planton);
    expect(p.tardePorBloque).toBe(PUNTOS_POR_DEFECTO.tardePorBloque); // llegar tarde no puede sumar
    expect(p.topeTarde).toBe(-10);
    expect(sonDeFabrica(p)).toBe(false);
    expect(sonDeFabrica(normalizarPuntos({}))).toBe(true);
  });

  it("lee lo que escribió el admin y avisa qué está mal", () => {
    const crudo = Object.fromEntries(Object.entries(PUNTOS_POR_DEFECTO).map(([k, v]) => [k, String(v)]));
    expect(leerPuntos(crudo)).toEqual({ ok: true, puntos: PUNTOS_POR_DEFECTO });
    expect(leerPuntos({ ...crudo, planton: "−12" })).toMatchObject({ ok: true, puntos: { planton: -12 } });
    expect(leerPuntos({ ...crudo, casa: "2.5" }).ok).toBe(false);
    expect(leerPuntos({ ...crudo, casa: "" }).ok).toBe(false);
    expect(leerPuntos({ ...crudo, casa: "150" }).ok).toBe(false);
    const r = leerPuntos({ ...crudo, topeTarde: "2" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("negativo");
    expect(leerPuntos({ ...crudo, casa: "-0" })).toMatchObject({ ok: true, puntos: { casa: 0 } });
  });

  it("la tabla usa los puntos del grupo", () => {
    const citada = h("2026-11-07", "21:30");
    const e = evento("e", "2026-11-07", {
      anfitrion_id: "juan",
      invitaciones: [
        { user_id: "juan", rsvp: "voy" },
        { user_id: "tomi", rsvp: "voy" },
      ],
      asistencias: [llego("tomi", citada, 100)], // Tomi llega 100 min tarde
    });
    const propios = { ...PUNTOS_POR_DEFECTO, asistencia: 1, casa: 50, tardePorBloque: -2, topeTarde: -20 };
    const pts = Object.fromEntries(tablaGeneral([e], { ...config, puntos: propios }).filas.map((f) => [f.userId, f.puntos]));
    // Juan: fue (1) + casa (50). Tomi: fue (1) + cumplió (2) + tarde: 90 min de exceso = 6 bloques × −2 = −12 + apagó la luz (3)
    expect(pts.juan).toBe(1 + 50);
    expect(pts.tomi).toBe(1 + 2 - 12 + 3);
    expect(puntosTardanza(300, 10, propios)).toBe(-20);
  });
});

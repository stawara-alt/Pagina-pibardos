import { describe, expect, it } from "vitest";
import { desdeInputs } from "../time";
import { categoriaEvento, participaciones, type ConfigReglas, type EventoCalculo } from "./reglas";

const config: ConfigReglas = { tolerancia_min: 10, umbral_salida_min: 15, horas_ultimo_momento: 6 };
const h = (fecha: string, hora: string) => desdeInputs(fecha, hora);

// Juntada en lo de Juan: citada viernes 21:30, pinchó sábado 03:10 (cruza la medianoche)
function juntada(extra: Partial<EventoCalculo> = {}): EventoCalculo {
  return {
    id: "e1",
    tipo: "casa",
    hora_citada: h("2026-12-11", "21:30"),
    hora_pinche: h("2026-12-12", "03:10"),
    usa_qr: true,
    anfitrion_id: "juan",
    creado_por: "juan",
    invitaciones: [],
    asistencias: [],
    historial: [],
    ...extra,
  };
}

const de = (ps: ReturnType<typeof participaciones>, id: string) => ps.find((p) => p.userId === id)!;

describe("tardanza", () => {
  it("llegar después de medianoche se calcula bien", () => {
    const e = juntada({
      invitaciones: [{ user_id: "tomi", rsvp: "voy" }],
      asistencias: [{ user_id: "tomi", llegada: h("2026-12-12", "00:15"), salida: null, salida_automatica: true }],
    });
    const p = de(participaciones(e, config), "tomi");
    expect(p.tardanzaMin).toBe(165);
    expect(p.llegoTarde).toBe(true);
  });

  it("dentro de la tolerancia es puntual, pero la tardanza real se guarda", () => {
    const e = juntada({
      asistencias: [{ user_id: "sofi", llegada: h("2026-12-11", "21:38"), salida: null, salida_automatica: true }],
    });
    const p = de(participaciones(e, config), "sofi");
    expect(p.tardanzaMin).toBe(8);
    expect(p.llegoTarde).toBe(false);
  });

  it("llegar antes de hora cuenta como 0, no negativo", () => {
    const e = juntada({
      asistencias: [{ user_id: "sofi", llegada: h("2026-12-11", "21:10"), salida: null, salida_automatica: true }],
    });
    expect(de(participaciones(e, config), "sofi").tardanzaMin).toBe(0);
  });

  it("el anfitrión no cuenta para la tardanza", () => {
    const p = de(participaciones(juntada(), config), "juan");
    expect(p.fue).toBe(true);
    expect(p.tardanzaMin).toBeNull();
    expect(p.minutosEnJuntada).toBe(340); // 21:30 → 03:10
  });
});

describe("salidas", () => {
  it("salida automática al pinchar = apagó la luz", () => {
    const e = juntada({
      asistencias: [
        { user_id: "facu", llegada: h("2026-12-11", "21:40"), salida: h("2026-12-12", "03:10"), salida_automatica: true },
      ],
    });
    const p = de(participaciones(e, config), "facu");
    expect(p.seFueAntes).toBe(false);
    expect(p.apagoLaLuz).toBe(true);
    expect(p.minutosEnJuntada).toBe(330);
  });

  it("se fue 1 h 10 min antes del pinche, cruzando la medianoche", () => {
    const e = juntada({
      asistencias: [
        { user_id: "tincho", llegada: h("2026-12-11", "21:45"), salida: h("2026-12-12", "02:00"), salida_automatica: false },
      ],
    });
    const p = de(participaciones(e, config), "tincho");
    expect(p.minutosAntesDelPinche).toBe(70);
    expect(p.seFueAntes).toBe(true);
    expect(p.apagoLaLuz).toBe(false);
  });

  it("irse dentro del umbral no cuenta como irse antes", () => {
    const e = juntada({
      asistencias: [
        { user_id: "lu", llegada: h("2026-12-11", "22:00"), salida: h("2026-12-12", "03:00"), salida_automatica: false },
      ],
    });
    expect(de(participaciones(e, config), "lu").seFueAntes).toBe(false);
  });
});

describe("datos faltantes", () => {
  it("evento sin QR: cuenta la asistencia pero no horarios", () => {
    const e = juntada({
      usa_qr: false,
      hora_pinche: null,
      asistencias: [{ user_id: "nico", llegada: h("2026-12-11", "23:00"), salida: null, salida_automatica: false }],
    });
    const p = de(participaciones(e, config), "nico");
    expect(p.fue).toBe(true);
    expect(p.tardanzaMin).toBeNull();
    expect(p.seFueAntes).toBeNull();
    expect(p.minutosEnJuntada).toBeNull();
  });

  it("fue pero sin horario de llegada: sin tardanza", () => {
    const e = juntada({ asistencias: [{ user_id: "cami", llegada: null, salida: null, salida_automatica: false }] });
    const p = de(participaciones(e, config), "cami");
    expect(p.fue).toBe(true);
    expect(p.tardanzaMin).toBeNull();
    expect(p.apagoLaLuz).toBeNull();
  });
});

describe("fiabilidad", () => {
  const e = juntada({
    invitaciones: [
      { user_id: "tomi", rsvp: "voy" }, // plantón
      { user_id: "nico", rsvp: "no_voy" }, // sorpresa
      { user_id: "lu", rsvp: null }, // no respondió
      { user_id: "cami", rsvp: "no_voy" }, // se bajó a último momento
      { user_id: "juan", rsvp: null }, // anfitrión
    ],
    asistencias: [{ user_id: "nico", llegada: h("2026-12-11", "22:00"), salida: null, salida_automatica: true }],
    historial: [
      { user_id: "cami", de: null, a: "voy", at: h("2026-12-09", "10:00") },
      { user_id: "cami", de: "voy", a: "no_voy", at: h("2026-12-11", "20:00") },
    ],
  });
  const ps = participaciones(e, config);

  it("plantón, sorpresa, sin responder y bajada", () => {
    expect(de(ps, "tomi")).toMatchObject({ fue: false, planton: true });
    expect(de(ps, "nico")).toMatchObject({ fue: true, sorpresa: true });
    expect(de(ps, "lu")).toMatchObject({ fue: false, sinResponder: true });
    expect(de(ps, "cami")).toMatchObject({ fue: false, bajadaUltimoMomento: true, planton: false });
  });

  it("el anfitrión no figura como sin responder", () => {
    expect(de(ps, "juan")).toMatchObject({ fue: true, sinResponder: false, esAnfitrion: true });
  });
});

describe("juntada de antes de la app (las respuestas no cuentan)", () => {
  const e = juntada({
    sin_respuestas: true,
    invitaciones: [
      { user_id: "tomi", rsvp: "voy" },
      { user_id: "nico", rsvp: "no_voy" },
      { user_id: "lu", rsvp: null },
      { user_id: "cami", rsvp: "no_voy" },
    ],
    asistencias: [
      { user_id: "nico", llegada: h("2026-12-11", "22:00"), salida: null, salida_automatica: true },
      { user_id: "lu", llegada: h("2026-12-11", "21:35"), salida: null, salida_automatica: true },
    ],
    historial: [
      { user_id: "cami", de: null, a: "voy", at: h("2026-12-09", "10:00") },
      { user_id: "cami", de: "voy", a: "no_voy", at: h("2026-12-11", "20:00") },
    ],
  });
  const ps = participaciones(e, config);

  it("nadie queda como plantón, sorpresa, sin responder ni bajada", () => {
    for (const p of ps) {
      expect(p, p.userId).toMatchObject({
        planton: false,
        sorpresa: false,
        sinResponder: false,
        cumplio: false,
        bajadaUltimoMomento: false,
      });
    }
  });

  it("lo demás sigue contando: quién fue, a qué hora llegó", () => {
    expect(de(ps, "lu")).toMatchObject({ fue: true, llegoTarde: false });
    expect(de(ps, "nico")).toMatchObject({ fue: true, tardanzaMin: 30, llegoTarde: true });
    expect(de(ps, "tomi")).toMatchObject({ fue: false });
  });
});

describe("organizador", () => {
  it("en una cena, el creador que fue figura como organizador (no como anfitrión)", () => {
    const e = juntada({
      tipo: "cena",
      anfitrion_id: null,
      creado_por: "sofi",
      asistencias: [{ user_id: "sofi", llegada: h("2026-12-11", "21:30"), salida: null, salida_automatica: true }],
    });
    const p = de(participaciones(e, config), "sofi");
    expect(p).toMatchObject({ organizo: true, esAnfitrion: false, tardanzaMin: 0 });
  });
});

describe("categoriaEvento", () => {
  it("cumpleaños, viajes y escapadas", () => {
    expect(categoriaEvento({ tipo: "casa", cumpleaneros: ["juan"] })).toBe("cumple");
    expect(categoriaEvento({ tipo: "especial", subtipo: "viaje" })).toBe("viaje");
    expect(categoriaEvento({ tipo: "especial", subtipo: "Escapada a Tigre" })).toBe("viaje");
    expect(categoriaEvento({ tipo: "especial", subtipo: "finde largo" })).toBe("viaje");
    expect(categoriaEvento({ tipo: "especial", subtipo: "recital" })).toBeNull();
    expect(categoriaEvento({ tipo: "casa", cumpleaneros: [] })).toBeNull();
  });
});

describe("salidas: previa y boliche", () => {
  // Previa en lo de Juan a las 23:00, boliche a la 01:30. La armó Lu (aunque la cargó Juan). Terminó 05:40.
  function salida(extra: Partial<EventoCalculo> = {}): EventoCalculo {
    return juntada({
      tipo: "salida",
      hora_citada: h("2026-12-11", "23:00"),
      hora_boliche: h("2026-12-12", "01:30"),
      hora_pinche: h("2026-12-12", "05:40"),
      anfitrion_id: "juan",
      creado_por: "juan",
      organizador_id: "lu",
      asistencias: [
        { user_id: "juan", llegada: h("2026-12-11", "23:00"), salida: h("2026-12-12", "04:00"), salida_automatica: false },
        { user_id: "lu", llegada: h("2026-12-11", "23:05"), salida: h("2026-12-12", "05:40"), salida_automatica: false },
        { user_id: "tomi", llegada: h("2026-12-11", "23:40"), salida: h("2026-12-12", "05:40"), salida_automatica: false },
        { user_id: "sofi", llegada: h("2026-12-12", "01:45"), salida: h("2026-12-12", "05:30"), salida_automatica: false },
        { user_id: "nico", llegada: h("2026-12-12", "01:35"), salida: h("2026-12-12", "05:40"), salida_automatica: false },
      ],
      ...extra,
    });
  }

  it("el que llega a la previa se mide contra la hora de la previa", () => {
    const p = de(participaciones(salida(), config), "tomi");
    expect(p.tardanzaMin).toBe(40);
    expect(p.llegoTarde).toBe(true);
  });

  it("el que va directo al boliche se mide contra la hora del boliche", () => {
    const ps = participaciones(salida(), config);
    expect(de(ps, "sofi").tardanzaMin).toBe(15);
    expect(de(ps, "sofi").llegoTarde).toBe(true);
    expect(de(ps, "nico").tardanzaMin).toBe(5);
    expect(de(ps, "nico").llegoTarde).toBe(false);
  });

  it("sin hora de boliche, todos contra la hora de la previa", () => {
    const p = de(participaciones(salida({ hora_boliche: null }), config), "nico");
    expect(p.tardanzaMin).toBe(155);
  });

  it("el de la previa pone casa: no llega tarde ni puntual, pero su salida cuenta", () => {
    const p = de(participaciones(salida(), config), "juan");
    expect(p.esAnfitrion).toBe(true);
    expect(p.tardanzaMin).toBeNull();
    expect(p.llegoTarde).toBeNull();
    expect(p.seFueAntes).toBe(true); // se fue 04:00, terminó 05:40
    expect(p.apagoLaLuz).toBe(false);
    expect(p.minutosEnJuntada).toBe(300); // 23:00 → 04:00
  });

  it("el último en irse apaga la luz", () => {
    const ps = participaciones(salida(), config);
    expect(de(ps, "lu").apagoLaLuz).toBe(true);
    expect(de(ps, "sofi").apagoLaLuz).toBe(true); // 10 min antes, dentro del umbral
  });

  it("suma como organizador el elegido, no el que la cargó", () => {
    const ps = participaciones(salida(), config);
    expect(de(ps, "lu").organizo).toBe(true);
    expect(de(ps, "juan").organizo).toBe(false);
  });

  it("si el organizador no fue, no suma", () => {
    const e = salida();
    const ps = participaciones(
      { ...e, invitaciones: [{ user_id: "lu", rsvp: "voy" }], asistencias: e.asistencias.filter((a) => a.user_id !== "lu") },
      config,
    );
    expect(de(ps, "lu").organizo).toBe(false);
  });
});

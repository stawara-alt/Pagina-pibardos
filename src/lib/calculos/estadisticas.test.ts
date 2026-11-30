import { describe, expect, it } from "vitest";
import { desdeInputs } from "../time";
import { asistenciaPorMes, estadisticasPorPersona, mapaDeCalor, premios } from "./estadisticas";
import type { ConfigReglas, EventoCalculo } from "./reglas";

const config: ConfigReglas = { tolerancia_min: 10, umbral_salida_min: 15, horas_ultimo_momento: 6 };
const h = (fecha: string, hora: string) => desdeInputs(fecha, hora);

function evento(id: string, fecha: string, extra: Partial<EventoCalculo>): EventoCalculo {
  const citada = h(fecha, "21:30");
  return {
    id,
    tipo: "casa",
    hora_citada: citada,
    hora_pinche: new Date(citada.getTime() + 5 * 3600_000), // 02:30
    usa_qr: true,
    anfitrion_id: "juan",
    creado_por: "juan",
    invitaciones: ["juan", "tomi", "sofi", "lu"].map((user_id) => ({ user_id, rsvp: "voy" as const })),
    asistencias: [],
    historial: [],
    ...extra,
  };
}
const a = (user_id: string, llegada: Date | null, salida: Date | null, auto = false) => ({
  user_id,
  llegada,
  salida,
  salida_automatica: auto,
});

// e1: Tomi llega 23:50 (140 min tarde) y se va 01:30 (1 h antes). Sofi puntual y se queda. Lu plantón.
const e1 = evento("e1", "2026-03-06", {
  asistencias: [
    a("tomi", h("2026-03-06", "23:50"), h("2026-03-07", "01:30")),
    a("sofi", h("2026-03-06", "21:35"), h("2026-03-07", "02:30"), true),
  ],
});
// e2 (julio): Tomi llega 00:10, Sofi 21:45 (15 min, tarde). Lu no respondió y no fue.
const e2 = evento("e2", "2026-07-10", {
  invitaciones: [
    { user_id: "juan", rsvp: "voy" },
    { user_id: "tomi", rsvp: "voy" },
    { user_id: "sofi", rsvp: "voy" },
    { user_id: "lu", rsvp: null },
  ],
  asistencias: [
    a("tomi", h("2026-07-11", "00:10"), h("2026-07-11", "02:30"), true),
    a("sofi", h("2026-07-10", "21:45"), h("2026-07-11", "02:30"), true),
  ],
});
const stats = new Map(estadisticasPorPersona([e1, e2], config).map((s) => [s.userId, s]));

describe("estadisticasPorPersona", () => {
  it("hora promedio de llegada cruzando la medianoche", () => {
    expect(stats.get("tomi")!.horaPromedioLlegada).toBe("00:00");
  });

  it("tardanza promedio, % tarde y peor tardanza", () => {
    const tomi = stats.get("tomi")!;
    expect(tomi.tardanzaPromedio).toBe(150); // (140 + 160) / 2
    expect(tomi.pctTarde).toBe(100);
    expect(tomi.peorTardanza).toEqual({ minutos: 160, eventoId: "e2" });
    const sofi = stats.get("sofi")!;
    expect(sofi.vecesTarde).toBe(1);
    expect(sofi.pctTarde).toBe(50);
  });

  it("salidas: veces que se fue antes, promedio y apagar la luz", () => {
    const tomi = stats.get("tomi")!;
    expect(tomi.vecesSeFueAntes).toBe(1);
    expect(tomi.promedioMinAntes).toBe(30); // (60 + 0) / 2
    expect(tomi.vecesApagoLaLuz).toBe(1);
    expect(stats.get("sofi")!.vecesApagoLaLuz).toBe(2);
  });

  it("asistencia, faltazos, plantones y horas", () => {
    const lu = stats.get("lu")!;
    expect(lu).toMatchObject({ invitado: 2, fue: 0, asistenciaPct: 0, faltazos: 2, plantones: 1, sinResponder: 1 });
    const juan = stats.get("juan")!;
    expect(juan).toMatchObject({ casas: 2, fue: 2, asistenciaPct: 100, minutosTotales: 600 });
    expect(stats.get("tomi")!.minutosTotales).toBe(100 + 140);
  });
});

describe("premios", () => {
  const lista = premios([...stats.values()]);
  const ganador = (clave: string) => lista.find((p) => p.clave === clave)!.podio.filter((x) => x.puesto === 1).map((x) => x.userId);

  it("asigna cada premio", () => {
    expect(ganador("anfitrion")).toEqual(["juan"]);
    expect(ganador("impuntual")).toEqual(["tomi"]);
    expect(ganador("puntual")).toEqual(["sofi"]);
    expect(ganador("apaga-la-luz")).toEqual(["sofi"]);
    expect(ganador("se-va-primero")).toEqual(["tomi"]);
    expect(ganador("falta")).toEqual(["lu"]);
    expect(ganador("voy-menos-confiable")).toEqual(["lu"]);
  });

  it("el podio respeta los empates y corta en el tercer puesto", () => {
    const base = [...stats.values()][0];
    const persona = (userId: string, casas: number) => ({ ...base, userId, casas });
    const podio = premios([persona("a", 5), persona("b", 3), persona("c", 3), persona("d", 2), persona("e", 1), persona("f", 1)])
      .find((p) => p.clave === "anfitrion")!.podio;
    expect(podio.map((x) => [x.userId, x.puesto])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 2],
    ]);
  });

  it("sin datos, el podio queda vacío", () => {
    expect(premios([]).every((p) => p.podio.length === 0)).toBe(true);
  });
});

describe("asistenciaPorMes", () => {
  it("cuenta juntadas y % de asistencia por mes", () => {
    const meses = asistenciaPorMes([e1, e2], config);
    expect(meses[2]).toEqual({ mes: 3, juntadas: 1, asistenciaPct: 75 }); // juan, tomi, sofi de 4
    expect(meses[6]).toEqual({ mes: 7, juntadas: 1, asistenciaPct: 75 });
    expect(meses[0]).toEqual({ mes: 1, juntadas: 0, asistenciaPct: null });
  });
});

describe("mapaDeCalor", () => {
  it("una fila por persona y una columna por juntada", () => {
    const { eventoIds, filas } = mapaDeCalor([e2, e1], config);
    expect(eventoIds).toEqual(["e1", "e2"]);
    expect(filas.get("juan")!.map((c) => c?.estado)).toEqual(["anfitrion", "anfitrion"]);
    expect(filas.get("sofi")!.map((c) => c?.estado)).toEqual(["fue", "tarde"]);
    expect(filas.get("lu")!.map((c) => c?.estado)).toEqual(["planton", "falto"]);
  });
});

// Sistema de puntos y tabla general.
// Los valores están todos acá para poder ajustarlos fácil.

import { participaciones, type ConfigReglas, type EventoCalculo, type Participacion } from "./reglas";

export const PUNTOS = {
  /** Ir a la juntada. */
  asistencia: 10,
  /** Ir a un festejo de cumpleaños (también el cumpleañero) o a un viaje/escapada: lo que más vale. */
  asistenciaEspecial: 30,
  /** Poner casa (además de la asistencia). */
  casa: 10,
  /** Organizar una cena o evento especial (y ir). */
  organizo: 3,
  /** Llegar dentro de la tolerancia. */
  puntual: 4,
  /** Por cada 15 minutos (o fracción) pasada la tolerancia... */
  tardePorBloque: -1,
  /** ...con este tope por juntada. */
  topeTarde: -5,
  /** Quedarse hasta que pincha. */
  apagoLaLuz: 3,
  /** Irse antes del pinche (más que el umbral). */
  seFueAntes: -1,
  /** Decir "Voy" y no ir: lo peor. */
  planton: -8,
  /** Bajarse a último momento (al menos avisó). */
  bajada: -4,
  /** No responder nunca. */
  sinResponder: -2,
  /** Decir "Voy" y cumplir. (Decir "No voy" y aparecer no suma extra: el que confirma bien vale más.) */
  cumplio: 2,
} as const;

export const CONCEPTOS = [
  { clave: "cumple", texto: "Fue a un cumpleaños" },
  { clave: "viaje", texto: "Fue a un viaje o escapada" },
  { clave: "asistencia", texto: "Fue a una juntada" },
  { clave: "casa", texto: "Puso casa" },
  { clave: "organizo", texto: "Organizó una salida" },
  { clave: "cumplio", texto: "Dijo que iba y fue" },
  { clave: "puntual", texto: "Llegó puntual" },
  { clave: "tarde", texto: "Llegó tarde" },
  { clave: "apagoLaLuz", texto: "Apagó la luz" },
  { clave: "seFueAntes", texto: "Se fue antes" },
  { clave: "sinResponder", texto: "No respondió" },
  { clave: "bajada", texto: "Se bajó a último momento" },
  { clave: "planton", texto: "Dijo que iba y no fue" },
] as const;

export type Concepto = (typeof CONCEPTOS)[number]["clave"];

/** Puntos por llegar tarde: -1 cada 15 min (o fracción) pasada la tolerancia, con tope. */
export function puntosTardanza(tardanzaMin: number, toleranciaMin: number): number {
  const exceso = tardanzaMin - toleranciaMin;
  if (exceso <= 0) return 0;
  return Math.max(PUNTOS.topeTarde, PUNTOS.tardePorBloque * Math.ceil(exceso / 15));
}

/** Puntos de una persona en un evento, por concepto. */
export function puntosDe(p: Participacion, config: ConfigReglas): Partial<Record<Concepto, number>> {
  const r: Partial<Record<Concepto, number>> = {};
  if (p.fue) {
    if (p.categoria === "cumple") r.cumple = PUNTOS.asistenciaEspecial;
    else if (p.categoria === "viaje") r.viaje = PUNTOS.asistenciaEspecial;
    else r.asistencia = PUNTOS.asistencia;
  }
  if (p.esAnfitrion) r.casa = PUNTOS.casa;
  if (p.organizo) r.organizo = PUNTOS.organizo;
  if (p.tardanzaMin !== null) {
    if (p.llegoTarde) r.tarde = puntosTardanza(p.tardanzaMin, config.tolerancia_min);
    else r.puntual = PUNTOS.puntual;
  }
  if (p.apagoLaLuz) r.apagoLaLuz = PUNTOS.apagoLaLuz;
  if (p.seFueAntes) r.seFueAntes = PUNTOS.seFueAntes;
  if (p.planton) r.planton = PUNTOS.planton;
  if (p.bajadaUltimoMomento) r.bajada = PUNTOS.bajada;
  if (p.sinResponder) r.sinResponder = PUNTOS.sinResponder;
  if (p.cumplio) r.cumplio = PUNTOS.cumplio;
  return r;
}

const suma = (r: Partial<Record<Concepto, number>>) => Object.values(r).reduce((a, b) => a + (b ?? 0), 0);

export type FilaTabla = {
  userId: string;
  puntos: number;
  /** Juntadas a las que estaba invitado (o fue). */
  invitado: number;
  fue: number;
  casas: number;
  planton: number;
  conceptos: Record<Concepto, { veces: number; puntos: number }>;
  /** Tardanza promedio en minutos (con la tardanza real), o null si no hay datos. */
  tardanzaPromedio: number | null;
  /** Puntos que sumó en la última juntada (null si no participó). */
  ultima: number | null;
  posicion: number;
  /** Lugares que subió (+) o bajó (-) con la última juntada. null si no hay con qué comparar. */
  cambio: number | null;
};

function vacio(userId: string): FilaTabla {
  const conceptos = Object.fromEntries(CONCEPTOS.map((c) => [c.clave, { veces: 0, puntos: 0 }])) as FilaTabla["conceptos"];
  return { userId, puntos: 0, invitado: 0, fue: 0, casas: 0, planton: 0, conceptos, tardanzaPromedio: null, ultima: null, posicion: 0, cambio: null };
}

function calcular(eventos: EventoCalculo[], config: ConfigReglas): FilaTabla[] {
  const filas = new Map<string, FilaTabla>();
  const tardanzas = new Map<string, number[]>();

  for (const e of eventos) {
    for (const p of participaciones(e, config)) {
      const f = filas.get(p.userId) ?? vacio(p.userId);
      filas.set(p.userId, f);
      f.invitado++;
      if (p.fue) f.fue++;
      if (p.esAnfitrion) f.casas++;
      if (p.planton) f.planton++;
      if (p.tardanzaMin !== null) tardanzas.set(p.userId, [...(tardanzas.get(p.userId) ?? []), p.tardanzaMin]);
      const pts = puntosDe(p, config);
      for (const [clave, valor] of Object.entries(pts) as [Concepto, number][]) {
        f.conceptos[clave].veces++;
        f.conceptos[clave].puntos += valor;
      }
      f.puntos += suma(pts);
    }
  }
  for (const [id, lista] of tardanzas) {
    const f = filas.get(id)!;
    f.tardanzaPromedio = Math.round(lista.reduce((a, b) => a + b, 0) / lista.length);
  }
  return ordenar([...filas.values()]);
}

/** Ordena y asigna posiciones. Desempate: más asistencias, menos plantones. Mismo puntaje y asistencias = mismo puesto. */
function ordenar(filas: FilaTabla[]): FilaTabla[] {
  filas.sort((a, b) => b.puntos - a.puntos || b.fue - a.fue || a.planton - b.planton || a.userId.localeCompare(b.userId));
  filas.forEach((f, i) => {
    const anterior = filas[i - 1];
    f.posicion = anterior && anterior.puntos === f.puntos && anterior.fue === f.fue && anterior.planton === f.planton ? anterior.posicion : i + 1;
  });
  return filas;
}

export type TablaGeneral = {
  filas: FilaTabla[];
  /** Evento más reciente incluido (contra el que se compara el movimiento). */
  ultimoEventoId: string | null;
};

/** Tabla general con el movimiento respecto de antes de la última juntada. */
export function tablaGeneral(eventos: EventoCalculo[], config: ConfigReglas): TablaGeneral {
  const ordenados = [...eventos].sort((a, b) => a.hora_citada.getTime() - b.hora_citada.getTime());
  const filas = calcular(ordenados, config);
  const ultimo = ordenados[ordenados.length - 1];
  if (!ultimo) return { filas, ultimoEventoId: null };

  const puntosUltima = new Map(
    participaciones(ultimo, config).map((p) => [p.userId, suma(puntosDe(p, config))]),
  );
  const antes = ordenados.length > 1 ? new Map(calcular(ordenados.slice(0, -1), config).map((f) => [f.userId, f.posicion])) : null;

  for (const f of filas) {
    f.ultima = puntosUltima.get(f.userId) ?? null;
    if (antes) {
      const previa = antes.get(f.userId);
      f.cambio = previa === undefined ? null : previa - f.posicion;
    }
  }
  return { filas, ultimoEventoId: ultimo.id };
}

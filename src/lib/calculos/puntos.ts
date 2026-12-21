// Sistema de puntos y tabla general.
// Estos son los valores de fábrica: cada grupo los puede cambiar desde Admin
// (se guardan en grupos.puntos y llegan acá en config.puntos).

import { participaciones, type ConfigReglas, type EventoCalculo, type Participacion } from "./reglas";

export const PUNTOS_POR_DEFECTO = {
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

  // Salidas: en vez de lo de ir, poner casa, organizar y quedarse hasta el final
  /** Ir a la previa. */
  salidaPrevia: 4,
  /** Ir al boliche. */
  salidaBoliche: 8,
  /** Hacer las dos: previa y boliche (además de cada una). */
  salidaLasDos: 3,
  /** Poner casa para la previa. */
  salidaCasa: 6,
  /** Organizar la salida (y ir). */
  salidaOrganizo: 4,
  /** Cerrar el boliche: quedarse hasta que se va el último. */
  salidaCerro: 4,
};

export type ClavePuntos = keyof typeof PUNTOS_POR_DEFECTO;
export type ValoresPuntos = Record<ClavePuntos, number>;

/** Los de fábrica (se mantiene el nombre viejo). */
export const PUNTOS: ValoresPuntos = PUNTOS_POR_DEFECTO;

/** Config para calcular la tabla: las reglas del grupo y, si las cambió, sus puntos. */
export type ConfigPuntos = ConfigReglas & { puntos?: ValoresPuntos };

export const LIMITE_PUNTOS = 100;

/** Lo que el admin puede cambiar, en el orden en que se muestra. */
export const CAMPOS_PUNTOS: {
  clave: ClavePuntos;
  texto: string;
  ayuda?: string;
  soloNegativo?: true;
  /** Los de las salidas se muestran aparte. */
  salida?: true;
}[] = [
  {
    clave: "asistenciaEspecial",
    texto: "Ir a un cumpleaños o a un viaje/escapada",
    ayuda: "En vez de lo de ir a una juntada común.",
  },
  { clave: "asistencia", texto: "Ir a cualquier otra juntada" },
  { clave: "cumplio", texto: "Decir que vas y cumplir" },
  { clave: "casa", texto: "Poner casa", ayuda: "Además de lo que suma por ir." },
  { clave: "organizo", texto: "Organizar una cena o evento y ir" },
  { clave: "puntual", texto: "Llegar puntual" },
  { clave: "apagoLaLuz", texto: "Quedarse hasta que pincha" },
  {
    clave: "tardePorBloque",
    texto: "Llegar tarde: por cada 15 min",
    ayuda: "Pasada la tolerancia. Va en negativo.",
    soloNegativo: true,
  },
  { clave: "topeTarde", texto: "Llegar tarde: lo máximo que resta", ayuda: "Por juntada. Va en negativo.", soloNegativo: true },
  { clave: "seFueAntes", texto: "Irse antes" },
  { clave: "sinResponder", texto: "No responder" },
  { clave: "bajada", texto: "Bajarse a último momento" },
  { clave: "planton", texto: "Decir que iba y no ir" },
  { clave: "salidaPrevia", texto: "Ir a la previa", salida: true },
  { clave: "salidaBoliche", texto: "Ir al boliche", salida: true },
  { clave: "salidaLasDos", texto: "Hacer las dos", ayuda: "Previa y boliche: se suma a lo de cada una.", salida: true },
  { clave: "salidaCasa", texto: "Poner casa para la previa", salida: true },
  { clave: "salidaOrganizo", texto: "Organizar la salida y ir", salida: true },
  { clave: "salidaCerro", texto: "Cerrar el boliche", ayuda: "Quedarse hasta que se va el último.", salida: true },
];

function valorValido(clave: ClavePuntos, v: unknown): v is number {
  const campo = CAMPOS_PUNTOS.find((c) => c.clave === clave);
  return typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= LIMITE_PUNTOS && !(campo?.soloNegativo && v > 0);
}

/** Puntos guardados (o null) → puntos completos: lo que falte o esté mal, de fábrica. */
export function normalizarPuntos(guardados: unknown): ValoresPuntos {
  const r = { ...PUNTOS_POR_DEFECTO };
  if (guardados && typeof guardados === "object") {
    for (const clave of Object.keys(r) as ClavePuntos[]) {
      const v = (guardados as Record<string, unknown>)[clave];
      if (valorValido(clave, v)) r[clave] = v;
    }
  }
  return r;
}

/** Lee lo que escribió el admin (texto de cada campo). */
export function leerPuntos(
  crudo: Record<string, string | null | undefined>,
): { ok: true; puntos: ValoresPuntos } | { ok: false; error: string } {
  const r = { ...PUNTOS_POR_DEFECTO };
  for (const campo of CAMPOS_PUNTOS) {
    const t = (crudo[campo.clave] ?? "").trim().replace("−", "-");
    if (!/^[-+]?\d{1,3}$/.test(t)) return { ok: false, error: `Poné un número entero en “${campo.texto}”.` };
    const v = Number(t);
    if (Math.abs(v) > LIMITE_PUNTOS) return { ok: false, error: `“${campo.texto}”: entre −${LIMITE_PUNTOS} y ${LIMITE_PUNTOS}.` };
    if (campo.soloNegativo && v > 0) return { ok: false, error: `“${campo.texto}” tiene que ser 0 o negativo.` };
    r[campo.clave] = v === 0 ? 0 : v; // sin "-0"
  }
  return { ok: true, puntos: r };
}

export function sonDeFabrica(p: ValoresPuntos): boolean {
  return (Object.keys(PUNTOS_POR_DEFECTO) as ClavePuntos[]).every((k) => p[k] === PUNTOS_POR_DEFECTO[k]);
}

export const CONCEPTOS = [
  { clave: "cumple", texto: "Fue a un cumpleaños" },
  { clave: "viaje", texto: "Fue a un viaje o escapada" },
  { clave: "asistencia", texto: "Fue a una juntada" },
  { clave: "casa", texto: "Puso casa" },
  { clave: "organizo", texto: "Organizó una cena o evento" },
  { clave: "previa", texto: "Fue a la previa" },
  { clave: "boliche", texto: "Fue al boliche" },
  { clave: "lasDos", texto: "Hizo previa y boliche" },
  { clave: "casaPrevia", texto: "Puso casa para la previa" },
  { clave: "organizoSalida", texto: "Organizó una salida" },
  { clave: "cerroBoliche", texto: "Cerró el boliche" },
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
export function puntosTardanza(tardanzaMin: number, toleranciaMin: number, PUNTOS: ValoresPuntos = PUNTOS_POR_DEFECTO): number {
  const exceso = tardanzaMin - toleranciaMin;
  if (exceso <= 0) return 0;
  return Math.max(PUNTOS.topeTarde, PUNTOS.tardePorBloque * Math.ceil(exceso / 15));
}

/** Puntos de una persona en un evento, por concepto. */
export function puntosDe(p: Participacion, config: ConfigPuntos): Partial<Record<Concepto, number>> {
  const PUNTOS = config.puntos ?? PUNTOS_POR_DEFECTO;
  const r: Partial<Record<Concepto, number>> = {};
  const salida = p.fuePrevia !== null;
  if (p.fue) {
    if (p.categoria === "cumple") r.cumple = PUNTOS.asistenciaEspecial;
    else if (p.categoria === "viaje") r.viaje = PUNTOS.asistenciaEspecial;
    else if (salida) {
      // Salidas: cada parte suma lo suyo, y hacer las dos suma un extra
      if (p.fuePrevia) r.previa = PUNTOS.salidaPrevia;
      if (p.fueBoliche) r.boliche = PUNTOS.salidaBoliche;
      if (p.fuePrevia && p.fueBoliche) r.lasDos = PUNTOS.salidaLasDos;
    } else r.asistencia = PUNTOS.asistencia;
  }
  if (p.esAnfitrion) {
    if (salida) r.casaPrevia = PUNTOS.salidaCasa;
    else r.casa = PUNTOS.casa;
  }
  if (p.organizo) {
    if (salida) r.organizoSalida = PUNTOS.salidaOrganizo;
    else r.organizo = PUNTOS.organizo;
  }
  if (p.tardanzaMin !== null) {
    if (p.llegoTarde) r.tarde = puntosTardanza(p.tardanzaMin, config.tolerancia_min, PUNTOS);
    else r.puntual = PUNTOS.puntual;
  }
  if (p.apagoLaLuz) {
    if (salida) r.cerroBoliche = PUNTOS.salidaCerro;
    else r.apagoLaLuz = PUNTOS.apagoLaLuz;
  }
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
  return {
    userId,
    puntos: 0,
    invitado: 0,
    fue: 0,
    casas: 0,
    planton: 0,
    conceptos,
    tardanzaPromedio: null,
    ultima: null,
    posicion: 0,
    cambio: null,
  };
}

function calcular(eventos: EventoCalculo[], config: ConfigPuntos): FilaTabla[] {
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
    f.posicion =
      anterior && anterior.puntos === f.puntos && anterior.fue === f.fue && anterior.planton === f.planton
        ? anterior.posicion
        : i + 1;
  });
  return filas;
}

export type TablaGeneral = {
  filas: FilaTabla[];
  /** Evento más reciente incluido (contra el que se compara el movimiento). */
  ultimoEventoId: string | null;
};

/** Tabla general con el movimiento respecto de antes de la última juntada. */
export function tablaGeneral(eventos: EventoCalculo[], config: ConfigPuntos): TablaGeneral {
  const ordenados = [...eventos].sort((a, b) => a.hora_citada.getTime() - b.hora_citada.getTime());
  const filas = calcular(ordenados, config);
  const ultimo = ordenados[ordenados.length - 1];
  if (!ultimo) return { filas, ultimoEventoId: null };

  const puntosUltima = new Map(participaciones(ultimo, config).map((p) => [p.userId, suma(puntosDe(p, config))]));
  const antes =
    ordenados.length > 1 ? new Map(calcular(ordenados.slice(0, -1), config).map((f) => [f.userId, f.posicion])) : null;

  for (const f of filas) {
    f.ultima = puntosUltima.get(f.userId) ?? null;
    if (antes) {
      const previa = antes.get(f.userId);
      f.cambio = previa === undefined ? null : previa - f.posicion;
    }
  }
  return { filas, ultimoEventoId: ultimo.id };
}

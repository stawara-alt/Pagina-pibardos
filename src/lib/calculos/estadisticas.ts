// Estadísticas del año: por persona, premios, asistencia por mes y mapa de calor.
// Funciones puras sobre las participaciones de reglas.ts.

import { horaDesdeMediodia, mesDe, minutosDesdeMediodia } from "../time";
import { participaciones, type ConfigReglas, type EventoCalculo, type Participacion } from "./reglas";

// ---------------------------------------------------------------------
// Por persona

export type StatsPersona = {
  userId: string;
  invitado: number;
  fue: number;
  /** 0–100, o null si nunca estuvo invitado. */
  asistenciaPct: number | null;
  /** Estaba invitado y no fue (respondiera lo que respondiera). */
  faltazos: number;
  /** Dijo "Voy" y no fue. */
  plantones: number;
  /** Pasó de "Voy" a "No voy" a último momento. */
  bajadas: number;
  /** Dijo "No voy" y apareció. */
  sorpresas: number;
  sinResponder: number;
  casas: number;
  organizo: number;
  /** Juntadas con hora de llegada registrada. */
  conLlegada: number;
  /** "22:05", o null sin datos. Promediada contando desde el mediodía (cruza bien la medianoche). */
  horaPromedioLlegada: string | null;
  tardanzaPromedio: number | null;
  vecesTarde: number;
  pctTarde: number | null;
  peorTardanza: { minutos: number; eventoId: string } | null;
  /** Juntadas con salida registrada. */
  conSalida: number;
  vecesSeFueAntes: number;
  /** Promedio de minutos antes del pinche, en todas las juntadas con salida (0 si se quedó). */
  promedioMinAntes: number | null;
  vecesApagoLaLuz: number;
  minutosTotales: number;
};

const promedio = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : null);

export function estadisticasPorPersona(eventos: EventoCalculo[], config: ConfigReglas): StatsPersona[] {
  const porPersona = new Map<string, Participacion[]>();
  for (const e of eventos) {
    for (const p of participaciones(e, config)) {
      porPersona.set(p.userId, [...(porPersona.get(p.userId) ?? []), p]);
    }
  }

  return [...porPersona.entries()].map(([userId, ps]) => {
    const fue = ps.filter((p) => p.fue);
    const conTardanza = ps.filter((p) => p.tardanzaMin !== null);
    const conSalida = ps.filter((p) => p.minutosAntesDelPinche !== null);
    const llegadas = ps.filter((p) => p.llegada).map((p) => minutosDesdeMediodia(p.llegada!));
    const peor = conTardanza.reduce<Participacion | null>(
      (max, p) => (!max || p.tardanzaMin! > max.tardanzaMin! ? p : max),
      null,
    );
    const promLlegada = promedio(llegadas);
    const promTardanza = promedio(conTardanza.map((p) => p.tardanzaMin!));
    const promAntes = promedio(conSalida.map((p) => p.minutosAntesDelPinche!));

    return {
      userId,
      invitado: ps.length,
      fue: fue.length,
      asistenciaPct: pct(fue.length, ps.length),
      faltazos: ps.length - fue.length,
      plantones: ps.filter((p) => p.planton).length,
      bajadas: ps.filter((p) => p.bajadaUltimoMomento).length,
      sorpresas: ps.filter((p) => p.sorpresa).length,
      sinResponder: ps.filter((p) => p.sinResponder).length,
      casas: ps.filter((p) => p.esAnfitrion).length,
      organizo: ps.filter((p) => p.organizo).length,
      conLlegada: llegadas.length,
      horaPromedioLlegada: promLlegada === null ? null : horaDesdeMediodia(promLlegada),
      tardanzaPromedio: promTardanza === null ? null : Math.round(promTardanza),
      vecesTarde: conTardanza.filter((p) => p.llegoTarde).length,
      pctTarde: pct(conTardanza.filter((p) => p.llegoTarde).length, conTardanza.length),
      peorTardanza: peor && peor.tardanzaMin! > 0 ? { minutos: peor.tardanzaMin!, eventoId: peor.eventoId } : null,
      conSalida: conSalida.length,
      vecesSeFueAntes: conSalida.filter((p) => p.seFueAntes).length,
      promedioMinAntes: promAntes === null ? null : Math.round(promAntes),
      vecesApagoLaLuz: conSalida.filter((p) => p.apagoLaLuz).length,
      minutosTotales: ps.reduce((a, p) => a + (p.minutosEnJuntada ?? 0), 0),
    };
  });
}

// ---------------------------------------------------------------------
// Premios

export type Premio = {
  clave: string;
  titulo: string;
  explicacion: string;
  /** Hasta 3 puestos; los empatados comparten puesto. */
  podio: { userId: string; valor: string; puesto: number }[];
};

type DefPremio = {
  clave: string;
  titulo: string;
  explicacion: string;
  /** Quién puede competir. */
  candidato: (s: StatsPersona) => boolean;
  /** Mayor = mejor para el premio. */
  puntaje: (s: StatsPersona) => number;
  valor: (s: StatsPersona) => string;
};

const veces = (n: number) => (n === 1 ? "1 vez" : `${n} veces`);

/** Para premios de puntualidad hace falta un mínimo de llegadas registradas. */
function minimoLlegadas(stats: StatsPersona[]): number {
  const max = Math.max(0, ...stats.map((s) => s.conLlegada));
  return Math.min(3, max);
}

export function premios(stats: StatsPersona[]): Premio[] {
  const minLleg = Math.max(1, minimoLlegadas(stats));
  const defs: DefPremio[] = [
    {
      clave: "anfitrion",
      titulo: "Anfitrión del año",
      explicacion: "El que más veces puso casa.",
      candidato: (s) => s.casas > 0,
      puntaje: (s) => s.casas,
      valor: (s) => veces(s.casas),
    },
    {
      clave: "apaga-la-luz",
      titulo: "El que apaga la luz",
      explicacion: "El que más veces se quedó hasta que pinchó.",
      candidato: (s) => s.vecesApagoLaLuz > 0,
      puntaje: (s) => s.vecesApagoLaLuz,
      valor: (s) => veces(s.vecesApagoLaLuz),
    },
    {
      clave: "puntual",
      titulo: "El más puntual",
      explicacion: `Menor tardanza promedio (con al menos ${minLleg} llegadas registradas).`,
      candidato: (s) => s.conLlegada >= minLleg && s.tardanzaPromedio !== null,
      puntaje: (s) => -(s.tardanzaPromedio ?? 0),
      valor: (s) => `${s.tardanzaPromedio} min de promedio`,
    },
    {
      clave: "impuntual",
      titulo: "El más impuntual",
      explicacion: `Mayor tardanza promedio (con al menos ${minLleg} llegadas registradas).`,
      candidato: (s) => s.conLlegada >= minLleg && (s.tardanzaPromedio ?? 0) > 0,
      puntaje: (s) => s.tardanzaPromedio ?? 0,
      valor: (s) => `${s.tardanzaPromedio} min de promedio`,
    },
    {
      clave: "se-va-primero",
      titulo: "El que se va primero",
      explicacion: "El que más veces se fue antes de que pinche.",
      candidato: (s) => s.vecesSeFueAntes > 0,
      puntaje: (s) => s.vecesSeFueAntes * 1000 + (s.promedioMinAntes ?? 0),
      valor: (s) => veces(s.vecesSeFueAntes),
    },
    {
      clave: "falta",
      titulo: "El que más falta",
      explicacion: "Más faltazos: estaba invitado y no fue.",
      candidato: (s) => s.faltazos > 0,
      puntaje: (s) => s.faltazos * 1000 - (s.asistenciaPct ?? 0),
      valor: (s) => `${s.faltazos} ${s.faltazos === 1 ? "faltazo" : "faltazos"}`,
    },
    {
      clave: "voy-menos-confiable",
      titulo: "El “voy” menos confiable",
      explicacion: "Dijo que iba y no fue, o se bajó a último momento.",
      candidato: (s) => s.plantones + s.bajadas > 0,
      puntaje: (s) => s.plantones * 2 + s.bajadas,
      valor: (s) =>
        [s.plantones && `${s.plantones} ${s.plantones === 1 ? "plantón" : "plantones"}`, s.bajadas && `${s.bajadas} ${s.bajadas === 1 ? "bajada" : "bajadas"}`]
          .filter(Boolean)
          .join(" y "),
    },
  ];

  return defs.map((d) => {
    const orden = stats.filter(d.candidato).sort((a, b) => d.puntaje(b) - d.puntaje(a));
    const podio: Premio["podio"] = [];
    let puestoAnterior = 0;
    orden.forEach((s, i) => {
      // Mismo puntaje que el anterior = mismo puesto ("1, 2, 2, 4…")
      const puesto = i > 0 && d.puntaje(orden[i - 1]) === d.puntaje(s) ? puestoAnterior : i + 1;
      puestoAnterior = puesto;
      if (puesto <= 3) podio.push({ userId: s.userId, valor: d.valor(s), puesto });
    });
    return { clave: d.clave, titulo: d.titulo, explicacion: d.explicacion, podio };
  });
}

// ---------------------------------------------------------------------
// Asistencia por mes

export type Mes = { mes: number; juntadas: number; asistenciaPct: number | null };

export function asistenciaPorMes(eventos: EventoCalculo[], config: ConfigReglas): Mes[] {
  const meses: Mes[] = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, juntadas: 0, asistenciaPct: null }));
  const acumulado = Array.from({ length: 12 }, () => ({ invitados: 0, fueron: 0 }));
  for (const e of eventos) {
    const i = mesDe(e.hora_citada) - 1;
    const ps = participaciones(e, config);
    meses[i].juntadas++;
    acumulado[i].invitados += ps.length;
    acumulado[i].fueron += ps.filter((p) => p.fue).length;
  }
  meses.forEach((m, i) => (m.asistenciaPct = pct(acumulado[i].fueron, acumulado[i].invitados)));
  return meses;
}

// ---------------------------------------------------------------------
// Mapa de calor persona × juntada

export type EstadoCelda = "anfitrion" | "fue" | "tarde" | "planton" | "falto";
export type Celda = { estado: EstadoCelda; tardanzaMin: number | null } | null; // null = no estaba invitado

export function mapaDeCalor(eventos: EventoCalculo[], config: ConfigReglas): { eventoIds: string[]; filas: Map<string, Celda[]> } {
  const ordenados = [...eventos].sort((a, b) => a.hora_citada.getTime() - b.hora_citada.getTime());
  const filas = new Map<string, Celda[]>();
  ordenados.forEach((e, j) => {
    for (const p of participaciones(e, config)) {
      if (!filas.has(p.userId)) filas.set(p.userId, Array(ordenados.length).fill(null));
      const estado: EstadoCelda = p.esAnfitrion
        ? "anfitrion"
        : p.fue
          ? p.llegoTarde
            ? "tarde"
            : "fue"
          : p.planton
            ? "planton"
            : "falto";
      filas.get(p.userId)![j] = { estado, tardanzaMin: p.tardanzaMin };
    }
  });
  return { eventoIds: ordenados.map((e) => e.id), filas };
}

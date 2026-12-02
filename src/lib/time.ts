// Todo lo que tenga que ver con fechas pasa por acá.
// En la base se guardan instantes en UTC; para mostrar y para leer formularios
// se usa siempre la hora de Buenos Aires.

import { TZDate, tz } from "@date-fns/tz";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { es } from "date-fns/locale";

export const TZ = "America/Argentina/Buenos_Aires";
const enAR = tz(TZ);

/** "2026-12-12" + "21:30" (hora argentina) → instante UTC */
export function desdeInputs(fecha: string, hora: string): Date {
  const mf = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const mh = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!mf || !mh) throw new Error("Fecha u hora con formato inválido");
  const [, a, m, d] = mf.map(Number);
  const [, hh, mm] = mh.map(Number);
  if (hh > 23 || mm > 59) throw new Error("Hora inválida");
  const local = new TZDate(a, m - 1, d, hh, mm, 0, TZ);
  if (local.getDate() !== d || local.getMonth() !== m - 1) throw new Error("Fecha inválida");
  return new Date(local.getTime());
}

/** Instante → "2026-12-12" en hora argentina (para <input type="date">) */
export function inputFecha(fecha: Date): string {
  return format(fecha, "yyyy-MM-dd", { in: enAR });
}

/** Instante → "21:30" en hora argentina (para <input type="time">) */
export function inputHora(fecha: Date): string {
  return format(fecha, "HH:mm", { in: enAR });
}

/** "21:30" */
export function hora(fecha: Date): string {
  return format(fecha, "HH:mm", { in: enAR });
}

/** "viernes 12/12" */
export function diaCorto(fecha: Date): string {
  return format(fecha, "EEEE d/M", { in: enAR, locale: es });
}

/** "12/12" */
export function diaMes(fecha: Date): string {
  return format(fecha, "d/M", { in: enAR });
}

/** "vie" */
export function diaAbreviado(fecha: Date): string {
  return format(fecha, "EEE", { in: enAR, locale: es }).replace(".", "");
}

/** "viernes 12 de diciembre" */
export function diaLargo(fecha: Date): string {
  return format(fecha, "EEEE d 'de' MMMM", { in: enAR, locale: es });
}

/** "diciembre 2026" */
export function mesAnio(fecha: Date): string {
  return format(fecha, "MMMM yyyy", { in: enAR, locale: es });
}

/** Número de día del mes en hora argentina */
export function diaDelMes(fecha: Date): number {
  return new TZDate(fecha.getTime(), TZ).getDate();
}

/** Día de la semana en hora argentina (0 = domingo … 6 = sábado) */
export function diaDeSemana(fecha: Date): number {
  return new TZDate(fecha.getTime(), TZ).getDay();
}

/** Año en hora argentina */
export function anio(fecha: Date): number {
  return new TZDate(fecha.getTime(), TZ).getFullYear();
}

/** Minutos enteros de `desde` a `hasta` (negativo si `hasta` es antes). */
export function minutosEntre(desde: Date, hasta: Date): number {
  return Math.round((hasta.getTime() - desde.getTime()) / 60_000);
}

/** 70 → "1 h 10 min", 45 → "45 min", 120 → "2 h" */
export function duracion(minutos: number): string {
  const m = Math.abs(Math.round(minutos));
  const h = Math.floor(m / 60);
  const resto = m % 60;
  if (h === 0) return `${resto} min`;
  if (resto === 0) return `${h} h`;
  return `${h} h ${resto} min`;
}

/**
 * Próximo cumpleaños a partir de `hoy` (hora argentina).
 * Solo importan el día y el mes (el año guardado se ignora).
 * Devuelve la fecha local "AAAA-MM-DD" y cuántos días faltan (0 = hoy).
 * Los nacidos el 29/2 lo festejan el 28/2 en los años no bisiestos.
 */
export function proximoCumple(cumple: string, hoy: Date): { fecha: string; dias: number } {
  const [, mes, dia] = cumple.split("-").map(Number);
  const hoyLocal = new TZDate(hoy.getTime(), TZ);
  const hoySinHora = new TZDate(hoyLocal.getFullYear(), hoyLocal.getMonth(), hoyLocal.getDate(), TZ);

  const enAnio = (a: number) => {
    const esBisiesto = (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
    const d = mes === 2 && dia === 29 && !esBisiesto ? 28 : dia;
    return new TZDate(a, mes - 1, d, TZ);
  };

  let a = hoySinHora.getFullYear();
  let fecha = enAnio(a);
  if (fecha.getTime() < hoySinHora.getTime()) {
    a += 1;
    fecha = enAnio(a);
  }
  return {
    fecha: format(fecha, "yyyy-MM-dd", { in: enAR }),
    dias: differenceInCalendarDays(fecha, hoySinHora, { in: enAR }),
  };
}

/**
 * Hora del día (Buenos Aires) como minutos contados desde el mediodía (0–1439).
 * Sirve para promediar horas de llegada que cruzan la medianoche:
 * 23:50 → 710 y 00:10 → 730, cuyo promedio (720) es 00:00 y no 12:00.
 */
export function minutosDesdeMediodia(fecha: Date): number {
  const d = new TZDate(fecha.getTime(), TZ);
  return (d.getHours() * 60 + d.getMinutes() - 720 + 1440) % 1440;
}

/** Inversa de minutosDesdeMediodia: 730 → "00:10" */
export function horaDesdeMediodia(minutos: number): string {
  const total = (Math.round(minutos) + 720) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Mes (1–12) en hora argentina */
export function mesDe(fecha: Date): number {
  return new TZDate(fecha.getTime(), TZ).getMonth() + 1;
}

/** Inicio y fin (exclusivo) de un año en hora argentina, como instantes UTC. */
export function rangoAnio(a: number): { desde: Date; hasta: Date } {
  return {
    desde: new Date(new TZDate(a, 0, 1, TZ).getTime()),
    hasta: new Date(new TZDate(a + 1, 0, 1, TZ).getTime()),
  };
}

/** Un mes en hora argentina: del 1 a las 00:00 al 1 del mes siguiente. */
export function rangoMes(a: number, m: number): { desde: Date; hasta: Date } {
  return {
    desde: new Date(new TZDate(a, m - 1, 1, TZ).getTime()),
    hasta: new Date(new TZDate(a, m, 1, TZ).getTime()),
  };
}

/** Suma días respetando la hora local. */
export function sumarDias(fecha: Date, dias: number): Date {
  return new Date(addDays(new TZDate(fecha.getTime(), TZ), dias).getTime());
}

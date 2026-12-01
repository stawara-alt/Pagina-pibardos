// Cuentas compartidas (como Splitwise). Funciones puras: se usan en el servidor
// y en el formulario (para mostrar cuánto le toca a cada uno mientras se escribe).
// Los montos se manejan SIEMPRE en centavos enteros, para no perder centavos al dividir.

export type Parte = { user_id: string; monto: number };

export type GastoParaSaldos = { pagado_por: string; monto: number; partes: Parte[] };
export type PagoParaSaldos = { de: string; a: string; monto: number };
export type Deuda = { de: string; a: string; monto: number };

/** Tope por gasto: 100 millones de pesos. */
export const MONTO_MAXIMO = 100_000_000_00;

/**
 * Lee un monto escrito a mano y lo pasa a centavos.
 * Acepta "12500", "12.500", "12.500,50", "12500,5", "$ 12.500", "12.5" y "12.50".
 * Con coma, la coma es el decimal. Sin coma, un punto seguido de 3 cifras es de miles.
 */
export function parsearMonto(texto: string | null | undefined): { ok: true; centavos: number } | { ok: false; error: string } {
  const limpio = (texto ?? "").replace(/[$\s]/g, "");
  if (limpio === "") return { ok: false, error: "Poné el monto." };
  let entero: string;
  let decimales = "";
  if (limpio.includes(",")) {
    const partes = limpio.split(",");
    if (partes.length !== 2) return { ok: false, error: "Revisá el monto." };
    [entero, decimales] = partes;
    if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(entero)) return { ok: false, error: "Revisá el monto." };
    entero = entero.replace(/\./g, "");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) {
    entero = limpio.replace(/\./g, "");
  } else if (/^\d+\.\d{1,2}$/.test(limpio)) {
    [entero, decimales] = limpio.split(".");
  } else if (/^\d+$/.test(limpio)) {
    entero = limpio;
  } else {
    return { ok: false, error: "Revisá el monto: solo números, con coma para los centavos." };
  }
  if (!/^\d{0,2}$/.test(decimales)) return { ok: false, error: "Como mucho dos decimales." };
  if (entero.length > 12) return { ok: false, error: "Ese monto es demasiado grande." };
  const centavos = Number(entero || "0") * 100 + Number(decimales.padEnd(2, "0") || "0");
  if (centavos <= 0) return { ok: false, error: "El monto tiene que ser mayor a cero." };
  if (centavos > MONTO_MAXIMO) return { ok: false, error: "Ese monto es demasiado grande." };
  return { ok: true, centavos };
}

/** 1234550 → "$ 12.345,50"; 1234500 → "$ 12.345". Igual en el servidor y en el celular. */
export function formatearPesos(centavos: number, opciones: { signo?: boolean } = {}): string {
  const negativo = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const pesos = Math.floor(abs / 100);
  const cent = abs % 100;
  const miles = String(pesos).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const texto = `$ ${miles}${cent ? `,${String(cent).padStart(2, "0")}` : ""}`;
  if (negativo) return `−${texto}`;
  return opciones.signo && abs > 0 ? `+${texto}` : texto;
}

/** Monto para precargar un campo de texto: 1234550 → "12345,50"; 1234500 → "12345". */
export function montoParaInput(centavos: number): string {
  const pesos = Math.floor(centavos / 100);
  const cent = centavos % 100;
  return cent ? `${pesos},${String(cent).padStart(2, "0")}` : String(pesos);
}

/**
 * Divide en partes iguales. Si el total es en pesos redondos, cada parte también
 * (nadie quiere transferir centavos): lo que sobra se reparte de a $1 entre los
 * primeros. Si el total tiene centavos, se reparte de a un centavo. La suma da exacto.
 */
export function repartirIgual(total: number, personas: string[]): Parte[] {
  const unicas = [...new Set(personas)];
  if (unicas.length === 0) return [];
  const unidad = total % 100 === 0 ? 100 : 1;
  const unidades = total / unidad;
  const base = Math.floor(unidades / unicas.length);
  const resto = unidades - base * unicas.length;
  return unicas.map((user_id, i) => ({ user_id, monto: (base + (i < resto ? 1 : 0)) * unidad }));
}

/**
 * Saldo de cada uno: lo que puso menos lo que le tocaba, más lo que pagó
 * de deudas menos lo que le pagaron. Positivo = le deben; negativo = debe.
 */
export function calcularSaldos(gastos: GastoParaSaldos[], pagos: PagoParaSaldos[]): Map<string, number> {
  const saldos = new Map<string, number>();
  const sumar = (id: string, monto: number) => saldos.set(id, (saldos.get(id) ?? 0) + monto);
  for (const g of gastos) {
    sumar(g.pagado_por, g.monto);
    for (const p of g.partes) sumar(p.user_id, -p.monto);
  }
  for (const p of pagos) {
    sumar(p.de, p.monto);
    sumar(p.a, -p.monto);
  }
  return saldos;
}

/**
 * Quién le paga a quién para quedar todos a mano, con pocas transferencias:
 * el que más debe le paga al que más le deben, y así hasta cerrar.
 */
export function simplificarDeudas(saldos: Map<string, number>): Deuda[] {
  const orden = (a: [string, number], b: [string, number]) => b[1] - a[1] || a[0].localeCompare(b[0]);
  const acreedores = [...saldos].filter(([, s]) => s > 0).sort(orden);
  const deudores = [...saldos].filter(([, s]) => s < 0).map(([id, s]) => [id, -s] as [string, number]).sort(orden);
  const deudas: Deuda[] = [];
  let i = 0;
  let j = 0;
  while (i < deudores.length && j < acreedores.length) {
    const monto = Math.min(deudores[i][1], acreedores[j][1]);
    if (monto > 0) deudas.push({ de: deudores[i][0], a: acreedores[j][0], monto });
    deudores[i][1] -= monto;
    acreedores[j][1] -= monto;
    if (deudores[i][1] === 0) i++;
    if (acreedores[j][1] === 0) j++;
  }
  return deudas;
}

type Quien = { id: string; rol: "admin" | "normal" };

/** Editar o borrar un gasto: el que lo cargó, el que pagó o un admin. */
export function puedeEditarGasto(g: { creado_por: string; pagado_por: string }, u: Quien): boolean {
  return u.rol === "admin" || g.creado_por === u.id || g.pagado_por === u.id;
}

/** Registrar un pago: el que paga, el que cobra o un admin. */
export function puedeRegistrarPago(p: { de: string; a: string }, u: Quien): boolean {
  return u.rol === "admin" || p.de === u.id || p.a === u.id;
}

/** Deshacer un pago: el que lo cargó, alguno de los dos o un admin. */
export function puedeBorrarPago(p: { de: string; a: string; creado_por: string }, u: Quien): boolean {
  return puedeRegistrarPago(p, u) || p.creado_por === u.id;
}

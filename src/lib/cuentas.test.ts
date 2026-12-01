import { describe, expect, it } from "vitest";
import {
  calcularSaldos,
  formatearPesos,
  montoParaInput,
  parsearMonto,
  puedeBorrarPago,
  puedeEditarGasto,
  puedeRegistrarPago,
  repartirIgual,
  simplificarDeudas,
} from "./cuentas";

const cent = (t: string) => {
  const r = parsearMonto(t);
  return r.ok ? r.centavos : r.error;
};

describe("parsearMonto", () => {
  it("entiende las formas comunes de escribir pesos", () => {
    expect(cent("12500")).toBe(1_250_000);
    expect(cent("12.500")).toBe(1_250_000);
    expect(cent("1.234.567")).toBe(123_456_700);
    expect(cent("12.500,50")).toBe(1_250_050);
    expect(cent("12500,5")).toBe(1_250_050);
    expect(cent("$ 12.500")).toBe(1_250_000);
    expect(cent(" 0,75 ")).toBe(75);
  });

  it("un punto con 1 o 2 cifras es decimal", () => {
    expect(cent("12.5")).toBe(1250);
    expect(cent("12.50")).toBe(1250);
    expect(cent("1500.25")).toBe(150_025);
  });

  it("rechaza lo que no es un monto", () => {
    for (const t of ["", "   ", "abc", "12,5,0", "1.50.0", "12,345", "-300", "0", "0,00", "1e5"]) {
      expect(parsearMonto(t).ok, t).toBe(false);
    }
    expect(parsearMonto(null).ok).toBe(false);
    expect(parsearMonto("1000000000").ok).toBe(false); // más de 100 millones
    expect(parsearMonto("100000000").ok).toBe(true);
  });
});

describe("formatearPesos", () => {
  it("usa punto de miles y coma decimal, sin centavos si no hay", () => {
    expect(formatearPesos(1_234_550)).toBe("$ 12.345,50");
    expect(formatearPesos(1_234_500)).toBe("$ 12.345");
    expect(formatearPesos(5)).toBe("$ 0,05");
    expect(formatearPesos(0)).toBe("$ 0");
    expect(formatearPesos(-150_000)).toBe("−$ 1.500");
    expect(formatearPesos(150_000, { signo: true })).toBe("+$ 1.500");
    expect(formatearPesos(0, { signo: true })).toBe("$ 0");
  });

  it("montoParaInput se puede volver a leer", () => {
    for (const c of [1, 99, 100, 1_234_550, 1_234_500]) {
      expect(cent(montoParaInput(c))).toBe(c);
    }
  });
});

describe("repartirIgual", () => {
  it("con pesos redondos, las partes también son en pesos redondos y suman exacto", () => {
    const partes = repartirIgual(1_000_000, ["a", "b", "c"]); // $10.000 entre 3
    expect(partes.map((p) => p.monto)).toEqual([333_400, 333_300, 333_300]);
    expect(partes.reduce((s, p) => s + p.monto, 0)).toBe(1_000_000);
    expect(partes.every((p) => p.monto % 100 === 0)).toBe(true);
  });

  it("con centavos, reparte de a un centavo", () => {
    const partes = repartirIgual(1_000_001, ["a", "b", "c"]);
    expect(partes.map((p) => p.monto)).toEqual([333_334, 333_334, 333_333]);
    expect(partes.reduce((s, p) => s + p.monto, 0)).toBe(1_000_001);
  });

  it("ignora repetidos y lista vacía", () => {
    expect(repartirIgual(301, ["a", "a", "b"])).toEqual([
      { user_id: "a", monto: 151 },
      { user_id: "b", monto: 150 },
    ]);
    expect(repartirIgual(300, [])).toEqual([]);
  });
});

describe("saldos y deudas", () => {
  it("el que puso de más tiene saldo a favor", () => {
    const s = calcularSaldos(
      [{ pagado_por: "a", monto: 30_000, partes: repartirIgual(30_000, ["a", "b", "c"]) }],
      [],
    );
    expect(Object.fromEntries(s)).toEqual({ a: 20_000, b: -10_000, c: -10_000 });
  });

  it("un pago acerca a los dos a cero", () => {
    const s = calcularSaldos(
      [{ pagado_por: "a", monto: 30_000, partes: repartirIgual(30_000, ["a", "b", "c"]) }],
      [{ de: "b", a: "a", monto: 10_000 }],
    );
    expect(Object.fromEntries(s)).toEqual({ a: 10_000, b: 0, c: -10_000 });
    expect(simplificarDeudas(s)).toEqual([{ de: "c", a: "a", monto: 10_000 }]);
  });

  it("los saldos siempre suman cero", () => {
    const s = calcularSaldos(
      [
        { pagado_por: "a", monto: 1_000_000, partes: repartirIgual(1_000_000, ["a", "b", "c"]) },
        { pagado_por: "b", monto: 450_050, partes: [{ user_id: "c", monto: 400_000 }, { user_id: "d", monto: 50_050 }] },
        { pagado_por: "d", monto: 77_777, partes: repartirIgual(77_777, ["a", "b", "c", "d"]) },
      ],
      [{ de: "c", a: "a", monto: 123_456 }],
    );
    expect([...s.values()].reduce((x, y) => x + y, 0)).toBe(0);
  });

  it("simplifica cadenas: si b le debe a a y c le debe a b, c le paga directo a a", () => {
    const s = calcularSaldos(
      [
        { pagado_por: "a", monto: 100, partes: [{ user_id: "b", monto: 100 }] },
        { pagado_por: "b", monto: 100, partes: [{ user_id: "c", monto: 100 }] },
      ],
      [],
    );
    expect(simplificarDeudas(s)).toEqual([{ de: "c", a: "a", monto: 100 }]);
  });

  it("cierra todas las deudas con a lo sumo n-1 transferencias", () => {
    const saldos = new Map([
      ["a", 5_000],
      ["b", 2_500],
      ["c", -4_000],
      ["d", -2_000],
      ["e", -1_500],
      ["f", 0],
    ]);
    const deudas = simplificarDeudas(saldos);
    expect(deudas.length).toBeLessThanOrEqual(4);
    const despues = new Map(saldos);
    for (const d of deudas) {
      despues.set(d.de, despues.get(d.de)! + d.monto);
      despues.set(d.a, despues.get(d.a)! - d.monto);
    }
    expect([...despues.values()].every((v) => v === 0)).toBe(true);
    expect(deudas[0]).toEqual({ de: "c", a: "a", monto: 4_000 });
  });

  it("sin deudas no hay nada para pagar", () => {
    expect(simplificarDeudas(new Map([["a", 0], ["b", 0]]))).toEqual([]);
    expect(simplificarDeudas(new Map())).toEqual([]);
  });
});

describe("permisos de cuentas", () => {
  const juan = { id: "juan", rol: "normal" as const };
  const admin = { id: "adm", rol: "admin" as const };
  it("un gasto lo edita quien lo cargó, quien pagó o un admin", () => {
    expect(puedeEditarGasto({ creado_por: "juan", pagado_por: "x" }, juan)).toBe(true);
    expect(puedeEditarGasto({ creado_por: "x", pagado_por: "juan" }, juan)).toBe(true);
    expect(puedeEditarGasto({ creado_por: "x", pagado_por: "y" }, juan)).toBe(false);
    expect(puedeEditarGasto({ creado_por: "x", pagado_por: "y" }, admin)).toBe(true);
  });
  it("un pago lo registra alguno de los dos o un admin", () => {
    expect(puedeRegistrarPago({ de: "juan", a: "x" }, juan)).toBe(true);
    expect(puedeRegistrarPago({ de: "x", a: "juan" }, juan)).toBe(true);
    expect(puedeRegistrarPago({ de: "x", a: "y" }, juan)).toBe(false);
    expect(puedeRegistrarPago({ de: "x", a: "y" }, admin)).toBe(true);
    expect(puedeBorrarPago({ de: "x", a: "y", creado_por: "juan" }, juan)).toBe(true);
    expect(puedeBorrarPago({ de: "x", a: "y", creado_por: "z" }, juan)).toBe(false);
  });
});

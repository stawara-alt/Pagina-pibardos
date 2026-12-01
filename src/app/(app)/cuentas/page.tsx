import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deshacerPagoAccion, guardarAliasAccion, registrarPagoAccion } from "@/app/acciones/cuentas";
import { Avatar } from "@/components/Avatar";
import { CopiarTexto } from "@/components/CopiarTexto";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Hoja, Mensaje, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { formatearPesos, montoParaInput, puedeBorrarPago, puedeRegistrarPago, type Deuda } from "@/lib/cuentas";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { aliasDelGrupo, resumenCuentas, type Gasto, type Pago } from "@/lib/datos/cuentas";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { emoji, mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { inputFecha } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";
import { MESES } from "@/lib/validacion";
import { linkWhatsApp } from "@/lib/whatsapp/mensajes";
import { urlBase } from "@/lib/url";

export const metadata: Metadata = { title: "Cuentas" };

type Props = { searchParams: Promise<{ anotado?: string }> };

export default function PaginaCuentas(props: Props) {
  return (
    <>
      <Titulo>Cuentas</Titulo>
      <Suspense fallback={<Cargando />}>
        <Contenido {...props} />
      </Suspense>
    </>
  );
}

type Movimiento = { tipo: "gasto"; fecha: string; orden: number; gasto: Gasto } | { tipo: "pago"; fecha: string; orden: number; pago: Pago };

/** "2026-11-28" → "28/11" */
function diaMesDe(fecha: string): string {
  const [, m, d] = fecha.split("-").map(Number);
  return `${d}/${m}`;
}

function mesDe(fecha: string): string {
  const [a, m] = fecha.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const anotado = Number((await searchParams).anotado);
  const [{ gastos, pagos, saldos, deudas }, usuarios, alias, config, base] = await Promise.all([
    resumenCuentas(yo.grupo_id),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    aliasDelGrupo(yo.grupo_id),
    obtenerConfiguracion(yo.grupo_id),
    urlBase(),
  ]);
  const mapa = mapaUsuarios(usuarios);
  const nombre = (id: string) => {
    const u = mapa.get(id);
    return u ? nombreCorto(u) : "Alguien";
  };
  const miSaldo = saldos.get(yo.id) ?? 0;

  // Primero las deudas en las que estoy yo
  const ordenadas = [...deudas].sort(
    (x, y) => Number(y.de === yo.id || y.a === yo.id) - Number(x.de === yo.id || x.a === yo.id) || y.monto - x.monto,
  );

  const movimientos: Movimiento[] = [
    ...gastos.map((g) => ({ tipo: "gasto" as const, fecha: g.fecha, orden: g.creado_at.getTime(), gasto: g })),
    ...pagos.map((p) => ({ tipo: "pago" as const, fecha: inputFecha(p.at), orden: p.at.getTime(), pago: p })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.orden - a.orden);
  const porMes = new Map<string, Movimiento[]>();
  for (const m of movimientos) {
    const clave = m.fecha.slice(0, 7);
    porMes.set(clave, [...(porMes.get(clave) ?? []), m]);
  }

  const conSaldo = usuarios
    .map((u) => ({ u, saldo: saldos.get(u.id) ?? 0 }))
    .filter((x) => x.saldo !== 0)
    .sort((a, b) => b.saldo - a.saldo);

  return (
    <>
      {Number.isInteger(anotado) && anotado > 0 && (
        <div className="mb-4">
          <Mensaje tipo="ok">Listo: quedó anotado un pago de {formatearPesos(anotado)}.</Mensaje>
        </div>
      )}
      <Hoja className="px-5 py-5">
        {miSaldo === 0 ? (
          <>
            <p className="font-semibold text-apagado">Tu saldo</p>
            <p className="font-display text-5xl leading-none font-extrabold text-tinta">Estás a mano</p>
          </>
        ) : (
          <>
            <p className="font-semibold text-apagado">{miSaldo > 0 ? "Te deben" : "Debés"}</p>
            <p
              className={`font-display text-6xl leading-none font-extrabold tabular-nums ${miSaldo > 0 ? "text-voy" : "text-novoy"}`}
            >
              {formatearPesos(Math.abs(miSaldo))}
            </p>
          </>
        )}
        {gastos.length > 0 && (
          <p className="mt-2 text-sm text-apagado">
            Sumando los {gastos.length} {gastos.length === 1 ? "gasto" : "gastos"} y los pagos que se cargaron.
          </p>
        )}
      </Hoja>

      <Link href="/cuentas/nuevo" className={`${clasesBoton.primario} mt-4 w-full`}>
        Cargar un gasto
      </Link>

      {gastos.length === 0 ? (
        <p className="mt-6 text-apagado">
          Cuando alguien pague algo para todos (las pizzas, la birra, la nafta, el Airbnb), cargalo acá: la app divide entre los que
          participaron y te dice quién le debe a quién.
        </p>
      ) : (
        <>
          <Subtitulo>Para quedar a mano</Subtitulo>
          {ordenadas.length === 0 ? (
            <Hoja className="px-4 py-4 font-semibold">Están todos a mano. 🤝</Hoja>
          ) : (
            <ul className="space-y-3">
              {ordenadas.map((d) => (
                <FilaDeuda
                  key={`${d.de}-${d.a}`}
                  deuda={d}
                  yo={yo}
                  de={mapa.get(d.de)}
                  a={mapa.get(d.a)}
                  aliasA={alias.get(d.a) ?? null}
                  aliasMio={alias.get(yo.id) ?? null}
                  grupo={config.nombre_grupo}
                  base={base}
                />
              ))}
            </ul>
          )}
          {ordenadas.length > 1 && (
            <p className="mt-2 text-xs text-apagado">
              Se juntan todas las deudas para que haya la menor cantidad de transferencias posible.
            </p>
          )}

          <details className="group mt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-tinta">
              Anotar otro pago
              <span className="transition-transform group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>
            <Hoja className="p-4">
              <FormConAccion accion={registrarPagoAccion} textoBoton="Anotar el pago" textoEnviando="Anotando…" limpiarAlGuardar>
                <fieldset>
                  <legend className="sr-only">Qué pasó</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["pague", "Yo le pagué"],
                        ["me_pagaron", "Me pagaron"],
                      ] as const
                    ).map(([valor, etiqueta], i) => (
                      <label
                        key={valor}
                        className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-linea bg-hoja px-3 text-center font-bold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
                      >
                        <input type="radio" name="sentido" value={valor} defaultChecked={i === 0} className="sr-only" />
                        {etiqueta}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Etiqueta htmlFor="pago-libre-persona">Con quién</Etiqueta>
                    <select id="pago-libre-persona" name="persona" required defaultValue="" className="campo">
                      <option value="" disabled>
                        Elegí
                      </option>
                      {usuarios
                        .filter((u) => u.id !== yo.id && (u.activo || saldos.get(u.id)))
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {nombreCorto(u)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <Etiqueta htmlFor="pago-libre-monto">Cuánto</Etiqueta>
                    <input id="pago-libre-monto" name="monto" required inputMode="decimal" placeholder="$" className="campo" autoComplete="off" />
                  </div>
                </div>
              </FormConAccion>
            </Hoja>
          </details>

          {conSaldo.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-tinta">
                Cómo está cada uno
                <span className="transition-transform group-open:rotate-180" aria-hidden>
                  ▾
                </span>
              </summary>
              <ul className="divide-y divide-linea rounded-2xl border border-linea bg-hoja">
                {conSaldo.map(({ u, saldo }) => (
                  <li key={u.id} className="flex items-center gap-3 px-4 py-2.5">
                    <Avatar persona={u} tamanio="sm" />
                    <span className="flex-1 font-semibold">{u.id === yo.id ? "Vos" : nombreCorto(u)}</span>
                    <span className={`font-bold tabular-nums ${saldo > 0 ? "text-voy" : "text-novoy"}`}>
                      {saldo > 0 ? "le deben " : "debe "}
                      {formatearPesos(Math.abs(saldo))}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <Subtitulo>Movimientos</Subtitulo>
          <div className="space-y-5">
            {[...porMes].map(([clave, lista]) => (
              <section key={clave}>
                <h3 className="mb-2 text-sm font-bold text-apagado first-letter:uppercase">{mesDe(`${clave}-01`)}</h3>
                <ul className="divide-y divide-linea rounded-2xl border border-linea bg-hoja">
                  {lista.map((m) =>
                    m.tipo === "gasto" ? (
                      <FilaGasto key={m.gasto.id} gasto={m.gasto} yoId={yo.id} nombre={nombre} mapa={mapa} />
                    ) : (
                      <li key={m.pago.id} className="flex items-center gap-3 px-4 py-3">
                        <span className="w-11 shrink-0 text-sm text-apagado">{diaMesDe(m.fecha)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">
                            {m.pago.de === yo.id ? "Le pagaste" : `${nombre(m.pago.de)} le pagó`} a{" "}
                            {m.pago.a === yo.id ? "vos" : nombre(m.pago.a)}
                          </span>
                          {puedeBorrarPago(m.pago, yo) && (
                            <form action={deshacerPagoAccion}>
                              <input type="hidden" name="id" value={m.pago.id} />
                              <button type="submit" className="min-h-9 text-sm font-semibold text-tinta">
                                Deshacer
                              </button>
                            </form>
                          )}
                        </span>
                        <span className="font-bold text-voy tabular-nums">{formatearPesos(m.pago.monto)}</span>
                      </li>
                    ),
                  )}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      <Subtitulo>Tu alias</Subtitulo>
      <FormConAccion accion={guardarAliasAccion} textoBoton="Guardar alias">
        <div>
          <Etiqueta htmlFor="cuentas-alias" ayuda="El alias o CBU de Mercado Pago o del banco. Lo ven los que te tengan que pagar.">
            Alias para que te transfieran
          </Etiqueta>
          <input
            id="cuentas-alias"
            name="alias"
            maxLength={60}
            defaultValue={alias.get(yo.id) ?? ""}
            placeholder="ej: juan.perez.mp"
            className="campo"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </div>
      </FormConAccion>
    </>
  );
}

function FilaDeuda({
  deuda,
  yo,
  de,
  a,
  aliasA,
  aliasMio,
  grupo,
  base,
}: {
  deuda: Deuda;
  yo: Usuario;
  de?: Usuario;
  a?: Usuario;
  aliasA: string | null;
  aliasMio: string | null;
  grupo: string;
  base: string;
}) {
  const nombreDe = de ? nombreCorto(de) : "Alguien";
  const nombreA = a ? nombreCorto(a) : "alguien";
  const pagoYo = deuda.de === yo.id;
  const cobroYo = deuda.a === yo.id;
  const monto = formatearPesos(deuda.monto);
  const recordatorio =
    `¡Hola ${nombreDe}! En las cuentas de ${grupo} figura que me debés ${monto}.` +
    (aliasMio ? ` Mi alias es ${aliasMio}.` : "") +
    ` Cuando me pases, marcalo acá: ${base}/cuentas`;

  return (
    <li>
      <Hoja className={`px-4 py-3 ${pagoYo || cobroYo ? "border-tinta/40" : ""}`}>
        <div className="flex items-center gap-3">
          <span className="flex shrink-0 -space-x-2">
            {de && <Avatar persona={de} tamanio="md" className="ring-2 ring-hoja" />}
            {a && <Avatar persona={a} tamanio="md" className="ring-2 ring-hoja" />}
          </span>
          <p className="min-w-0 flex-1 leading-tight">
            {pagoYo ? (
              <>
                Le pagás a <strong>{nombreA}</strong>
              </>
            ) : cobroYo ? (
              <>
                <strong>{nombreDe}</strong> te paga
              </>
            ) : (
              <>
                <strong>{nombreDe}</strong> le paga a <strong>{nombreA}</strong>
              </>
            )}
          </p>
          <span
            className={`font-display text-2xl font-bold tabular-nums ${pagoYo ? "text-novoy" : cobroYo ? "text-voy" : "text-texto"}`}
          >
            {monto}
          </span>
        </div>

        {pagoYo && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {aliasA ? (
              <>
                <span>
                  Alias de {nombreA}: <strong className="break-all">{aliasA}</strong>
                </span>
                <CopiarTexto texto={aliasA} />
              </>
            ) : (
              <span className="text-apagado">{nombreA} todavía no cargó su alias.</span>
            )}
          </p>
        )}

        {(puedeRegistrarPago(deuda, yo) || (cobroYo && de?.telefono)) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {cobroYo && de?.telefono && (
              <a
                href={linkWhatsApp(recordatorio, de.telefono)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center rounded-lg bg-[#1f8f4e] px-3 text-sm font-bold text-white"
              >
                Recordarle por WhatsApp
              </a>
            )}
            {puedeRegistrarPago(deuda, yo) && (
              <details className="group w-full">
                <summary className="inline-flex min-h-10 cursor-pointer list-none items-center rounded-lg border border-linea bg-hoja px-3 text-sm font-bold text-tinta hover:border-tinta">
                  {pagoYo ? "Ya le pagué" : cobroYo ? "Ya me pagó" : "Marcar como pagado"}
                </summary>
                <FormConAccion accion={registrarPagoAccion} textoBoton="Anotar el pago" textoEnviando="Anotando…" className="mt-3">
                  <input type="hidden" name="de" value={deuda.de} />
                  <input type="hidden" name="a" value={deuda.a} />
                  <div>
                    <Etiqueta htmlFor={`pago-${deuda.de}-${deuda.a}`} ayuda="Si fue una parte nomás, cambiá el monto.">
                      Cuánto
                    </Etiqueta>
                    <input
                      id={`pago-${deuda.de}-${deuda.a}`}
                      name="monto"
                      inputMode="decimal"
                      defaultValue={montoParaInput(deuda.monto)}
                      className="campo"
                      autoComplete="off"
                    />
                  </div>
                </FormConAccion>
              </details>
            )}
          </div>
        )}
      </Hoja>
    </li>
  );
}

function FilaGasto({
  gasto: g,
  yoId,
  nombre,
  mapa,
}: {
  gasto: Gasto;
  yoId: string;
  nombre: (id: string) => string;
  mapa: Map<string, Usuario>;
}) {
  const miParte = g.partes.find((p) => p.user_id === yoId)?.monto ?? 0;
  const pagueYo = g.pagado_por === yoId;
  return (
    <li>
      <Link href={`/cuentas/${g.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-tinta-50/50">
        <span className="w-11 shrink-0 text-sm text-apagado">{diaMesDe(g.fecha)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{g.descripcion}</span>
          <span className="block truncate text-sm text-apagado">
            {pagueYo ? "Pagaste vos" : `Pagó ${nombre(g.pagado_por)}`}
            {g.evento && (
              <>
                {" en "}
                <span aria-hidden>{emoji(g.evento)} </span>
                {titulo(g.evento, mapa)}
              </>
            )}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-bold tabular-nums">{formatearPesos(g.monto)}</span>
          <span className="block text-xs font-semibold text-apagado tabular-nums">
            {miParte ? `te toca ${formatearPesos(miParte)}` : "no participás"}
          </span>
        </span>
      </Link>
    </li>
  );
}

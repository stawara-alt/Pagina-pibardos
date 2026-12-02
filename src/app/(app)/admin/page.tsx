import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  aprobarPedidoAccion,
  deshacerReinicioAccion,
  guardarConfig,
  guardarPuntosAccion,
  puntosDeFabricaAccion,
  rechazarPedidoAccion,
  reiniciarConteoAccion,
} from "@/app/acciones/usuarios";
import { CAMPOS_PUNTOS, PUNTOS_POR_DEFECTO } from "@/lib/calculos/puntos";
import { diaLargo, hora } from "@/lib/time";
import { Avatar } from "@/components/Avatar";
import { FormConAccion } from "@/components/FormConAccion";
import {
  Cargando,
  Etiqueta,
  Hoja,
  Mensaje,
  Subtitulo,
  Titulo,
  clasesBoton,
} from "@/components/ui";
import { requerirAdmin } from "@/lib/auth";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { listarPendientes, listarUsuarios } from "@/lib/datos/usuarios";
import { mostrarTelefono } from "@/lib/telefono";
import { nombreCorto } from "@/lib/tipos";
import { urlBase } from "@/lib/url";
import { linkWhatsApp } from "@/lib/whatsapp/mensajes";

export const metadata: Metadata = { title: "Admin" };

type Props = {
  searchParams: Promise<{
    aprobado?: string;
    puntos?: string;
    conteo?: string;
  }>;
};

export default function PaginaAdmin(props: Props) {
  return (
    <>
      <Titulo volver={{ href: "/perfil", texto: "Tu perfil" }}>Admin</Titulo>
      <Suspense fallback={<Cargando />}>
        <Contenido {...props} />
      </Suspense>
    </>
  );
}

function CampoNumero({
  id,
  etiqueta,
  ayuda,
  valor,
  unidad,
}: {
  id: string;
  etiqueta: string;
  ayuda: string;
  valor: number;
  unidad: string;
}) {
  return (
    <div>
      <Etiqueta htmlFor={id} ayuda={ayuda}>
        {etiqueta}
      </Etiqueta>
      <div className="flex items-center gap-2">
        <input
          id={id}
          name={id}
          type="number"
          inputMode="numeric"
          min={0}
          required
          defaultValue={valor}
          className="campo w-28"
        />
        <span className="text-apagado">{unidad}</span>
      </div>
    </div>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirAdmin();
  const {
    aprobado,
    puntos: avisoPuntos,
    conteo: avisoConteo,
  } = await searchParams;
  const [personas, pedidos, config, base] = await Promise.all([
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    listarPendientes(yo.grupo_id),
    obtenerConfiguracion(yo.grupo_id),
    urlBase(),
  ]);
  const recienAprobado = aprobado
    ? personas.find((p) => p.id === aprobado)
    : undefined;
  const linkGrupo = `${base}/g/${config.codigo}`;
  const adminsActivos = personas.filter(
    (p) => p.activo && p.rol === "admin",
  ).length;
  const invitacion =
    `Sumate a la app de juntadas de ${config.nombre_grupo} 🍻\nEntrá acá: ${linkGrupo}\n(o escribí el código ${config.codigo})\n` +
    `Si no estás en la lista, tocá "Pedir entrar", cargá tus datos y te apruebo.`;

  return (
    <>
      {recienAprobado && (
        <div className="mb-4 space-y-2">
          <Mensaje tipo="ok">
            Listo: {nombreCorto(recienAprobado)} ya es parte del grupo y puede
            entrar con su PIN.
          </Mensaje>
          {recienAprobado.telefono && (
            <a
              href={linkWhatsApp(
                `¡Listo ${nombreCorto(recienAprobado)}! Ya podés entrar a Juntadas: ${linkGrupo}`,
                recienAprobado.telefono,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={`${clasesBoton.whatsapp} w-full`}
            >
              Avisarle por WhatsApp
            </a>
          )}
        </div>
      )}

      {pedidos.length > 0 && (
        <section id="pedidos" className="mb-6">
          <h2 className="mb-3 font-display text-2xl font-bold">
            {pedidos.length === 1
              ? "1 pedido para entrar"
              : `${pedidos.length} pedidos para entrar`}
          </h2>
          <ul className="space-y-3">
            {pedidos.map((p) => (
              <li key={p.id}>
                <Hoja className="border-talvez/50 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar persona={p} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{nombreCorto(p)}</p>
                      <p className="truncate text-sm text-apagado">
                        {p.nombre}
                        {p.telefono && ` · ${mostrarTelefono(p.telefono)}`}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <form action={rechazarPedidoAccion}>
                      <input type="hidden" name="id" value={p.id} />
                      <button
                        type="submit"
                        className={`${clasesBoton.secundario} w-full`}
                      >
                        Rechazar
                      </button>
                    </form>
                    <form action={aprobarPedidoAccion}>
                      <input type="hidden" name="id" value={p.id} />
                      <button
                        type="submit"
                        className={`${clasesBoton.primario} w-full`}
                      >
                        Aprobar
                      </button>
                    </form>
                  </div>
                </Hoja>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Hoja className="p-4">
        <p className="text-sm text-apagado">Código para entrar al grupo</p>
        <p className="font-display text-5xl leading-none font-extrabold tracking-[0.12em]">
          {config.codigo}
        </p>
        <p className="mt-2 text-sm break-all text-apagado">{linkGrupo}</p>
        <p className="mt-2 text-sm">
          Con el link o el código, cada uno toca <strong>Pedir entrar</strong>,
          carga sus datos y vos lo aprobás acá.
        </p>
        <a
          href={linkWhatsApp(invitacion)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${clasesBoton.whatsapp} mt-3 w-full`}
        >
          Mandar el link al grupo
        </a>
      </Hoja>

      <Subtitulo
        extra={
          <Link href="/admin/personas/nueva" className="font-bold text-tinta">
            Sumar persona
          </Link>
        }
      >
        Personas ({personas.filter((p) => p.activo).length})
      </Subtitulo>
      {adminsActivos === 1 && (
        <p className="mb-3 rounded-xl border border-talvez/40 bg-talvez-50 px-4 py-3 text-sm">
          <strong>Sos el único admin.</strong> Si te olvidás el PIN, nadie te lo
          puede cambiar desde la app. Conviene que haya otro: entrá a una
          persona y marcá &ldquo;Admin&rdquo;.
        </p>
      )}
      <Hoja>
        <ul className="divide-y divide-linea">
          {personas.map((p) => (
            <li key={p.id}>
              <Link
                href={`/admin/personas/${p.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-papel/60"
              >
                <Avatar persona={p} className={p.activo ? "" : "opacity-40"} />
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate font-bold ${p.activo ? "" : "text-apagado"}`}
                  >
                    {nombreCorto(p)}
                  </p>
                  <p className="truncate text-sm text-apagado">
                    {p.nombre}
                    {!p.telefono && (
                      <span className="ml-2 text-talvez">sin WhatsApp</span>
                    )}
                  </p>
                </div>
                {p.rol === "admin" && (
                  <span className="rounded-full bg-tinta-50 px-2.5 py-1 text-xs font-bold text-tinta">
                    Admin
                  </span>
                )}
                {!p.activo && (
                  <span className="rounded-full bg-papel px-2.5 py-1 text-xs font-bold text-apagado">
                    Inactivo
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </Hoja>

      <Subtitulo>Configuración</Subtitulo>
      <FormConAccion accion={guardarConfig} textoBoton="Guardar configuración">
        <div>
          <Etiqueta htmlFor="config-nombre_grupo">Nombre del grupo</Etiqueta>
          <input
            id="config-nombre_grupo"
            name="nombre_grupo"
            required
            maxLength={30}
            defaultValue={config.nombre_grupo}
            className="campo"
          />
        </div>
        <div>
          <Etiqueta
            htmlFor="config-codigo"
            ayuda="Si lo cambiás, el código y el link viejos dejan de funcionar."
          >
            Código para entrar
          </Etiqueta>
          <input
            id="config-codigo"
            name="codigo"
            required
            minLength={2}
            maxLength={12}
            defaultValue={config.codigo}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="campo w-48 font-display text-2xl font-extrabold tracking-[0.15em] uppercase"
          />
        </div>
        <CampoNumero
          id="tolerancia_min"
          etiqueta="Tolerancia de llegada"
          ayuda="Hasta esta tardanza cuenta como puntual (el promedio usa la tardanza real)."
          valor={config.tolerancia_min}
          unidad="minutos"
        />
        <CampoNumero
          id="umbral_salida_min"
          etiqueta="Irse antes"
          ayuda="Si alguien se va más de esto antes del pinche, cuenta como que se fue antes."
          valor={config.umbral_salida_min}
          unidad="minutos"
        />
        <CampoNumero
          id="horas_aviso_pinche"
          etiqueta="Aviso para cerrar la juntada"
          ayuda="Si nadie marcó que pinchó, se le avisa al creador pasadas estas horas desde la hora citada."
          valor={config.horas_aviso_pinche}
          unidad="horas"
        />
        <CampoNumero
          id="horas_ultimo_momento"
          etiqueta="Bajarse a último momento"
          ayuda="Pasar de Voy a No voy dentro de estas horas antes de la hora citada."
          valor={config.horas_ultimo_momento}
          unidad="horas"
        />
      </FormConAccion>

      <section id="puntos" className="scroll-mt-4">
        <Subtitulo
          extra={
            config.puntos_propios ? (
              <span className="text-sm font-semibold text-talvez">
                Cambiados
              </span>
            ) : undefined
          }
        >
          Puntos de la tabla
        </Subtitulo>
        <p className="mb-4 text-sm text-apagado">
          Cuánto suma o resta cada cosa en la tabla general. Al guardar se
          recalcula toda la tabla con los valores nuevos (también las juntadas
          que ya pasaron). Usá números enteros, en negativo para lo que resta.
        </p>
        {avisoPuntos === "fabrica" && (
          <div className="mb-4">
            <Mensaje tipo="ok">Listo: volvieron los puntos de siempre.</Mensaje>
          </div>
        )}
        <FormConAccion accion={guardarPuntosAccion} textoBoton="Guardar puntos">
          <Hoja>
            <ul className="divide-y divide-linea">
              {CAMPOS_PUNTOS.map((c) => {
                const distinto =
                  config.puntos[c.clave] !== PUNTOS_POR_DEFECTO[c.clave];
                return (
                  <li
                    key={c.clave}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <label
                      htmlFor={`puntos-${c.clave}`}
                      className="min-w-0 flex-1"
                    >
                      <span className="block font-semibold leading-tight">
                        {c.texto}
                      </span>
                      <span className="block text-xs text-apagado">
                        {c.ayuda ? `${c.ayuda} ` : ""}
                        {distinto
                          ? `De fábrica: ${PUNTOS_POR_DEFECTO[c.clave]}.`
                          : ""}
                      </span>
                    </label>
                    <div className="w-20 shrink-0">
                      <input
                        id={`puntos-${c.clave}`}
                        name={c.clave}
                        type="number"
                        step={1}
                        min={-100}
                        max={c.soloNegativo ? 0 : 100}
                        required
                        defaultValue={config.puntos[c.clave]}
                        className={`campo text-center font-display text-xl font-bold ${distinto ? "border-talvez" : ""}`}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Hoja>
        </FormConAccion>
        {config.puntos_propios && (
          <form action={puntosDeFabricaAccion} className="mt-2">
            <button
              type="submit"
              className="min-h-11 w-full text-sm font-semibold text-tinta"
            >
              Volver a los puntos de siempre
            </button>
          </form>
        )}
      </section>

      <section id="conteo" className="scroll-mt-4">
        <Subtitulo>Reiniciar el conteo</Subtitulo>
        {avisoConteo === "reiniciado" && (
          <div className="mb-3">
            <Mensaje tipo="ok">
              Listo: el conteo arranca de cero desde ahora.
            </Mensaje>
          </div>
        )}
        {avisoConteo === "deshecho" && (
          <div className="mb-3">
            <Mensaje tipo="ok">Listo: se sacó el reinicio.</Mensaje>
          </div>
        )}
        {config.conteo_desde ? (
          <p className="mb-3 text-sm">
            El conteo se reinició el{" "}
            <strong className="first-letter:uppercase">
              {diaLargo(config.conteo_desde)}
            </strong>{" "}
            a las {hora(config.conteo_desde)}. En{" "}
            <strong>Números → Desde el reinicio</strong> cuenta solo lo que pasó
            después.
          </p>
        ) : (
          <p className="mb-3 text-sm text-apagado">
            Arranca una tabla nueva desde cero (por ejemplo, una temporada
            nueva). No se borra nada: lo de antes sigue en cada mes, cada año y
            en Histórico.
          </p>
        )}
        <details className="group">
          <summary
            className={`${clasesBoton.secundario} w-full cursor-pointer list-none`}
          >
            {config.conteo_desde
              ? "Reiniciar de nuevo desde hoy"
              : "Reiniciar el conteo desde hoy"}
          </summary>
          <form
            action={reiniciarConteoAccion}
            className="mt-3 rounded-xl bg-talvez-50 p-4"
          >
            <p className="mb-3 text-sm">
              Desde ahora, la tabla de <strong>Desde el reinicio</strong>{" "}
              empieza en cero para todos. Las juntadas de antes no se borran.
            </p>
            <button type="submit" className={`${clasesBoton.primario} w-full`}>
              Sí, reiniciar desde hoy
            </button>
          </form>
        </details>
        {config.conteo_desde && (
          <form action={deshacerReinicioAccion} className="mt-2">
            <button
              type="submit"
              className="min-h-11 w-full text-sm font-semibold text-tinta"
            >
              Sacar el reinicio
            </button>
          </form>
        )}
      </section>

      <Link
        href="/admin/personas/nueva"
        className={`${clasesBoton.secundario} mt-8 w-full`}
      >
        Sumar a alguien al grupo
      </Link>
    </>
  );
}

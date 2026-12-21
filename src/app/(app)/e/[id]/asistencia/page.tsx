import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { guardarAsistencia } from "@/app/acciones/asistencia";
import { Avatar } from "@/components/Avatar";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Hoja, Subtitulo, Titulo } from "@/components/ui";
import { puedeCorregir } from "@/lib/asistencia";
import { requerirUsuario } from "@/lib/auth";
import { correccionesDe } from "@/lib/datos/asistencia";
import { obtenerEvento } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { diaCorto, diaMes, hora } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";

export const metadata: Metadata = { title: "Asistencia" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaAsistencia({ params }: Props) {
  return (
    <Suspense fallback={<Cargando lineas={4} />}>
      <Contenido params={params} />
    </Suspense>
  );
}

const CAMPO: Record<string, string> = {
  llegada: "llegada",
  salida: "salida",
  fue: "si fue",
  hora_pinche: "hora de pinche",
};

function textoCambio(valor: string | null): string {
  if (!valor) return "vacío";
  if (/^\d{4}-\d{2}-\d{2}T/.test(valor)) return hora(new Date(valor));
  return valor;
}

async function Contenido({ params }: Props) {
  const yo = await requerirUsuario();
  const { id } = await params;
  const [evento, usuarios] = await Promise.all([
    obtenerEvento(id, yo.grupo_id),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
  ]);
  if (!evento) notFound();
  if (!puedeCorregir(evento, yo)) redirect(`/e/${id}`);
  if (evento.estado === "cancelado") redirect(`/e/${id}`);

  const mapa = mapaUsuarios(usuarios);
  const cambios = await correccionesDe(id);
  const conHorarios = evento.usa_qr || evento.es_retroactivo;
  const abierto = evento.estado === "programado" || evento.estado === "en_curso";
  const asistencia = new Map(evento.asistencias.map((a) => [a.user_id, a]));
  const rsvp = new Map(evento.invitaciones.map((i) => [i.user_id, i.rsvp]));
  // Si todavía no se cargó nada en un evento sin QR, se arranca con todos marcados
  // (en las pasadas) o con los que dijeron que iban: después se desmarca al que faltó.
  const sinCargar = !evento.usa_qr && evento.asistencias.filter((a) => a.user_id !== evento.anfitrion_id).length === 0;
  const ids = [
    ...new Set([
      ...(evento.anfitrion_id ? [evento.anfitrion_id] : []),
      ...evento.invitaciones.map((i) => i.user_id),
      ...asistencia.keys(),
    ]),
  ];
  const filas = ids
    .map((uid) => mapa.get(uid))
    .filter((u): u is Usuario => !!u)
    .sort((a, b) =>
      a.id === evento.anfitrion_id ? -1 : b.id === evento.anfitrion_id ? 1 : nombreCorto(a).localeCompare(nombreCorto(b)),
    );

  // Personas activas que no figuran en el evento (por ejemplo, alguien que se sumó al grupo después)
  const enLista = new Set(ids);
  const otros = usuarios
    .filter((u) => u.activo && !enLista.has(u.id))
    .sort((a, b) => nombreCorto(a).localeCompare(nombreCorto(b)));

  const salida = evento.tipo === "salida";
  const fila = (u: Usuario, invitado: boolean) => {
    const a = asistencia.get(u.id);
    const esAnfitrion = u.id === evento.anfitrion_id;
    const fue = esAnfitrion || !!a || (invitado && sinCargar && (evento.es_retroactivo || rsvp.get(u.id) === "voy"));
    return (
      <li key={u.id} className="px-4 py-3">
        <input type="hidden" name="persona" value={u.id} />
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            name={`fue_${u.id}`}
            defaultChecked={fue}
            disabled={esAnfitrion}
            className="size-5 accent-tinta"
          />
          {esAnfitrion && <input type="hidden" name={`fue_${u.id}`} value="on" />}
          <Avatar persona={u} tamanio="sm" />
          <span className="flex-1 font-bold">
            {nombreCorto(u)}
            {a?.editado_manual && <span title="Corregido a mano"> ✏️</span>}
          </span>
          {esAnfitrion && <span className="text-sm text-apagado">{salida ? "hizo la previa" : "pone casa"}</span>}
        </label>
        {conHorarios && (!esAnfitrion || salida) && (
          <Horarios
            soloSalida={esAnfitrion}
            plegado={evento.es_retroactivo && !a?.llegada && !a?.salida}
            uid={u.id}
            llegada={a?.llegada ? hora(a.llegada) : ""}
            salida={a?.salida ? hora(a.salida) : ""}
          />
        )}
      </li>
    );
  };

  return (
    <>
      <Titulo volver={{ href: `/e/${id}`, texto: "Volver" }}>
        {evento.es_retroactivo && abierto ? "¿Quién fue?" : "Asistencia"}
      </Titulo>
      <p className="-mt-3 mb-5 text-apagado first-letter:uppercase">
        {titulo(evento, mapa)}, {diaCorto(evento.hora_citada)} a las {hora(evento.hora_citada)}.{" "}
        {evento.es_retroactivo
          ? "Destildá a los que no fueron. Los horarios son opcionales y aproximados: no cuentan para la tardanza."
          : evento.usa_qr
            ? "Corregí lo que haga falta, por ejemplo si alguien se olvidó de escanear. Cada cambio queda registrado y marcado con ✏️."
            : "Marcá quién fue."}
      </p>

      <FormConAccion accion={guardarAsistencia} textoBoton={abierto ? "Guardar" : "Guardar cambios"}>
        <input type="hidden" name="id" value={id} />
        <Hoja>
          <ul className="divide-y divide-linea">{filas.map((u) => fila(u, true))}</ul>
        </Hoja>

        {otros.length > 0 && (
          <div>
            <h2 className="mb-1 text-sm font-bold">No estaban invitados</h2>
            <p className="mb-2 text-xs text-apagado">
              Si alguien fue igual (o se sumó al grupo después), tildalo y queda como invitado.
            </p>
            <Hoja>
              <ul className="divide-y divide-linea">{otros.map((u) => fila(u, false))}</ul>
            </Hoja>
          </div>
        )}

        {conHorarios && (
          <div>
            <Etiqueta htmlFor={`pinche-${evento.id}`} ayuda="Las horas después de medianoche se toman como del día siguiente.">
              Hora en que pinchó
            </Etiqueta>
            <input
              id={`pinche-${evento.id}`}
              name="pinche"
              type="time"
              defaultValue={evento.hora_pinche ? hora(evento.hora_pinche) : ""}
              className="campo w-40"
            />
          </div>
        )}

        {abierto && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-linea bg-hoja p-3">
            <input
              type="checkbox"
              name="cerrar"
              value="1"
              defaultChecked={evento.es_retroactivo || !evento.usa_qr}
              className="mt-1 size-5 accent-tinta"
            />
            <span>
              <span className="block font-bold">Cerrar la juntada al guardar</span>
              <span className="block text-sm text-apagado">Recién ahí cuenta para la tabla y los números.</span>
            </span>
          </label>
        )}
      </FormConAccion>

      {cambios.length > 0 && (
        <>
          <Subtitulo>Cambios registrados</Subtitulo>
          <ol className="space-y-1.5 text-sm">
            {cambios.map((c, i) => {
              const actor = c.actor_id ? mapa.get(c.actor_id) : undefined;
              const sobre = c.user_id ? mapa.get(c.user_id) : undefined;
              const quien = actor ? nombreCorto(actor) : "Alguien";
              let texto: string;
              switch (c.accion) {
                case "marcar_salida":
                  texto = `marcó que ${sobre ? nombreCorto(sobre) : "alguien"} se fue a las ${textoCambio(c.despues)}`;
                  break;
                case "deshacer_salida":
                  texto = `deshizo la salida de ${sobre ? nombreCorto(sobre) : "alguien"}`;
                  break;
                case "pinchar":
                  texto =
                    c.campo === "ultimo_se_fue"
                      ? `marcó la salida del último: terminó a las ${textoCambio(c.despues)}`
                      : `marcó que pinchó a las ${textoCambio(c.despues)}`;
                  break;
                case "cerrar_evento":
                  texto = "cerró la juntada";
                  break;
                default:
                  texto = `cambió ${CAMPO[c.campo ?? ""] ?? c.campo}${sobre ? ` de ${nombreCorto(sobre)}` : ""}: ${textoCambio(c.antes)} → ${textoCambio(c.despues)}`;
              }
              return (
                <li key={i} className="flex gap-2">
                  <span className="w-20 shrink-0 text-apagado tabular-nums">
                    {diaMes(c.at)} {hora(c.at)}
                  </span>
                  <span>
                    <strong>{quien}</strong> {texto}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </>
  );
}

function Horarios({
  plegado,
  uid,
  llegada,
  salida,
  soloSalida = false,
}: {
  plegado: boolean;
  uid: string;
  llegada: string;
  salida: string;
  /** El de la previa de una salida: no llega (está en su casa), pero sí se va */
  soloSalida?: boolean;
}) {
  const campos = (
    <div className="mt-2 grid grid-cols-2 gap-2 pl-8">
      {soloSalida ? (
        <p className="self-end pb-3 text-xs text-apagado">Hizo la previa</p>
      ) : (
        <label className="text-xs text-apagado">
          Llegó
          <input type="time" name={`llegada_${uid}`} defaultValue={llegada} className="campo mt-0.5" />
        </label>
      )}
      <label className="text-xs text-apagado">
        Se fue
        <input type="time" name={`salida_${uid}`} defaultValue={salida} className="campo mt-0.5" />
      </label>
    </div>
  );
  if (!plegado) return campos;
  return (
    <details className="mt-1 pl-8">
      <summary className="min-h-8 cursor-pointer text-xs font-semibold text-tinta">Agregar horarios aproximados</summary>
      <div className="-ml-8">{campos}</div>
    </details>
  );
}

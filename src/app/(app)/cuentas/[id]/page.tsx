import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { borrarGastoAccion } from "@/app/acciones/cuentas";
import { Avatar } from "@/components/Avatar";
import { Cargando, Hoja, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { formatearPesos, puedeEditarGasto } from "@/lib/cuentas";
import { gastoPorId } from "@/lib/datos/cuentas";
import { esUuid } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { emoji, mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { nombreCorto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Gasto" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaGasto(props: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}

async function Contenido({ params }: Props) {
  const yo = await requerirUsuario();
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const [gasto, usuarios] = await Promise.all([gastoPorId(id, yo.grupo_id), listarUsuarios(yo.grupo_id, { incluirInactivos: true })]);
  if (!gasto) notFound();
  const mapa = mapaUsuarios(usuarios);
  const nombre = (uid: string) => {
    const u = mapa.get(uid);
    return u ? (uid === yo.id ? "Vos" : nombreCorto(u)) : "Alguien";
  };
  const [a, m, d] = gasto.fecha.split("-").map(Number);
  const iguales = gasto.partes.every((p) => Math.abs(p.monto - gasto.partes[0].monto) <= 100);
  const edito = puedeEditarGasto(gasto, yo);

  return (
    <>
      <Titulo volver={{ href: "/cuentas", texto: "Cuentas" }}>{gasto.descripcion}</Titulo>
      <p className="-mt-3 font-display text-6xl leading-none font-extrabold tabular-nums">{formatearPesos(gasto.monto)}</p>

      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-apagado">Pagó</dt>
        <dd className="flex items-center gap-2 font-semibold">
          {mapa.get(gasto.pagado_por) && <Avatar persona={mapa.get(gasto.pagado_por)!} tamanio="sm" />}
          {nombre(gasto.pagado_por)}
        </dd>
        <dt className="text-apagado">Fecha</dt>
        <dd className="font-semibold">
          {d}/{m}/{a}
        </dd>
        {gasto.evento && (
          <>
            <dt className="text-apagado">Juntada</dt>
            <dd>
              <Link href={`/e/${gasto.evento.id}`} className="font-semibold text-tinta">
                <span aria-hidden>{emoji(gasto.evento)} </span>
                {titulo(gasto.evento, mapa)}
              </Link>
            </dd>
          </>
        )}
        <dt className="text-apagado">Cargó</dt>
        <dd className="font-semibold">{nombre(gasto.creado_por)}</dd>
      </dl>

      <Subtitulo extra={<span className="text-sm text-apagado">{iguales ? "partes iguales" : "cada uno distinto"}</span>}>
        Entre {gasto.partes.length}
      </Subtitulo>
      <Hoja>
        <ul className="divide-y divide-linea">
          {gasto.partes.map((p) => {
            const u = mapa.get(p.user_id);
            return (
              <li key={p.user_id} className={`flex items-center gap-3 px-4 py-2.5 ${p.user_id === yo.id ? "bg-tinta-50/60" : ""}`}>
                {u && <Avatar persona={u} tamanio="sm" />}
                <span className="flex-1 font-semibold">{nombre(p.user_id)}</span>
                <span className="font-bold tabular-nums">{formatearPesos(p.monto)}</span>
              </li>
            );
          })}
        </ul>
      </Hoja>

      {edito && (
        <section className="mt-8 space-y-3 border-t border-linea pt-6">
          <Link href={`/cuentas/${gasto.id}/editar`} className={`${clasesBoton.secundario} w-full`}>
            Editar
          </Link>
          <details className="group">
            <summary className={`${clasesBoton.peligro} w-full cursor-pointer list-none`}>Borrar gasto</summary>
            <form action={borrarGastoAccion} className="mt-3 rounded-xl bg-novoy-50 p-4">
              <input type="hidden" name="id" value={gasto.id} />
              <p className="mb-3 text-sm">Se saca de las cuentas y se recalcula quién le debe a quién.</p>
              <button type="submit" className="min-h-11 w-full rounded-xl bg-novoy px-4 font-bold text-white">
                Sí, borrarlo
              </button>
            </form>
          </details>
        </section>
      )}
    </>
  );
}

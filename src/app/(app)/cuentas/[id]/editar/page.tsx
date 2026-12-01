import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FormGasto } from "@/components/FormGasto";
import { Cargando, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { montoParaInput, puedeEditarGasto, repartirIgual } from "@/lib/cuentas";
import { opcionesDeEventos } from "@/lib/cuentas-ui";
import { eventosParaGasto, gastoPorId } from "@/lib/datos/cuentas";
import { esUuid } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios } from "@/lib/eventos-ui";

export const metadata: Metadata = { title: "Editar gasto" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaEditarGasto(props: Props) {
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
  const gasto = await gastoPorId(id, yo.grupo_id);
  if (!gasto) notFound();
  if (!puedeEditarGasto(gasto, yo)) redirect(`/cuentas/${id}`);

  const [todos, eventos] = await Promise.all([
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    eventosParaGasto(yo.grupo_id, gasto.event_id),
  ]);
  // Activos, más los inactivos que ya estaban en este gasto
  const enGasto = new Set([gasto.pagado_por, ...gasto.partes.map((p) => p.user_id)]);
  const personas = todos.filter((u) => u.activo || enGasto.has(u.id));
  const participantes = gasto.partes.map((p) => p.user_id);
  // ¿Se había dividido en partes iguales?
  const iguales = repartirIgual(gasto.monto, participantes);
  const eranIguales = gasto.partes.every((p) => iguales.some((x) => x.user_id === p.user_id && x.monto === p.monto));

  return (
    <>
      <Titulo volver={{ href: `/cuentas/${id}`, texto: "El gasto" }}>Editar gasto</Titulo>
      <FormGasto
        textoBoton="Guardar cambios"
        personas={personas}
        eventos={opcionesDeEventos(eventos, mapaUsuarios(todos))}
        volver={`/cuentas`}
        valores={{
          id: gasto.id,
          descripcion: gasto.descripcion,
          monto: montoParaInput(gasto.monto),
          pagado_por: gasto.pagado_por,
          fecha: gasto.fecha,
          event_id: gasto.event_id,
          participantes,
          modo: eranIguales ? "iguales" : "montos",
          partes: Object.fromEntries(gasto.partes.map((p) => [p.user_id, montoParaInput(p.monto)])),
        }}
      />
    </>
  );
}

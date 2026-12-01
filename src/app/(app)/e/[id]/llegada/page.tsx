import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { grupoDeEvento } from "@/lib/datos/grupos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { RegistrarLlegada } from "./RegistrarLlegada";

export const metadata: Metadata = { title: "Llegada" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

export default function PaginaLlegada(props: Props) {
  return (
    <Suspense fallback={<Cargando lineas={1} />}>
      <Contenido {...props} />
    </Suspense>
  );
}

async function Contenido({ params, searchParams }: Props) {
  const yo = await requerirUsuario();
  const { id } = await params;
  const { error } = await searchParams;
  const [evento, usuarios] = await Promise.all([obtenerEvento(id, yo.grupo_id), listarUsuarios(yo.grupo_id, { incluirInactivos: true })]);
  if (!evento) {
    // QR de una juntada de otro grupo: se explica en vez de mostrar un 404
    const otro = esUuid(id) ? await grupoDeEvento(id) : null;
    if (!otro) notFound();
    return (
      <RegistrarLlegada
        eventoId={id}
        titulo={otro.nombre}
        vencido={false}
        mensajeFijo={{
          tipo: "error",
          titulo: "Ese QR es de otro grupo",
          detalle: `Es una juntada de ${otro.nombre} y entraste con una cuenta de otro grupo. Cambiá de grupo desde Vos y escaneá de nuevo.`,
        }}
      />
    );
  }
  return <RegistrarLlegada eventoId={evento.id} titulo={titulo(evento, mapaUsuarios(usuarios))} vencido={error === "vencido"} />;
}

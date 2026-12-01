import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { obtenerEvento } from "@/lib/datos/eventos";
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
  await requerirUsuario();
  const { id } = await params;
  const { error } = await searchParams;
  const [evento, usuarios] = await Promise.all([obtenerEvento(id), listarUsuarios({ incluirInactivos: true })]);
  if (!evento) notFound();
  return <RegistrarLlegada eventoId={evento.id} titulo={titulo(evento, mapaUsuarios(usuarios))} vencido={error === "vencido"} />;
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { grupoDeEvento } from "@/lib/datos/grupos";
import { misPerfiles } from "@/lib/datos/usuarios";
import { JuntadaDeOtroGrupo } from "@/components/JuntadaDeOtroGrupo";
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
    // Si también estás en ese grupo, pasás y se anota la llegada con la hora del escaneo
    const otro = esUuid(id) ? await grupoDeEvento(id) : null;
    if (!otro) notFound();
    const perfil = (await misPerfiles(yo.cuenta_id!)).find((p) => p.grupo_id === otro.id);
    return <JuntadaDeOtroGrupo grupo={otro} perfil={perfil} siguiente={`/e/${id}/llegada`} porQR />;
  }
  return <RegistrarLlegada eventoId={evento.id} titulo={titulo(evento, mapaUsuarios(usuarios))} vencido={error === "vencido"} />;
}

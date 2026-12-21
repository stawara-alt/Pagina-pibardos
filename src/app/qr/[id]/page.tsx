import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/ui";
import { puedeMostrarQR, puedePinchar } from "@/lib/asistencia";
import { requerirUsuario } from "@/lib/auth";
import { obtenerEvento } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { hora } from "@/lib/time";
import { ModoQR } from "./ModoQR";

export const metadata: Metadata = { title: "Modo QR" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaQR({ params }: Props) {
  return (
    <main className="min-h-dvh bg-white">
      <Suspense
        fallback={
          <div className="p-6">
            <Cargando lineas={1} />
          </div>
        }
      >
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: Props) {
  const yo = await requerirUsuario();
  const { id } = await params;
  const [evento, usuarios] = await Promise.all([
    obtenerEvento(id, yo.grupo_id),
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
  ]);
  if (!evento) notFound();
  if (!puedeMostrarQR(evento, yo)) redirect(`/e/${id}`);
  const mapa = mapaUsuarios(usuarios);
  const personas = Object.fromEntries(
    usuarios.map((u) => [u.id, { id: u.id, nombre: u.nombre, apodo: u.apodo, color: u.color, foto_version: u.foto_version }]),
  );
  return (
    <ModoQR
      eventoId={evento.id}
      titulo={titulo(evento, mapa)}
      horaCitada={hora(evento.hora_citada)}
      soyAnfitrion={evento.anfitrion_id === yo.id}
      yoId={yo.id}
      // Si todavía nadie abrió el QR, lo abro yo: entonces voy a poder pinchar
      puedoPinchar={puedePinchar({ ...evento, qr_abierto_por: evento.qr_abierto_por ?? yo.id }, yo)}
      personas={personas}
      cerrado={evento.estado === "pinchado" || evento.estado === "cancelado"}
      salida={evento.tipo === "salida"}
    />
  );
}

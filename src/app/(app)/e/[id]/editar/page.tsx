import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FormEvento } from "@/components/FormEvento";
import { Cargando, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { obtenerEvento } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { puedeGestionarEvento } from "@/lib/permisos";
import { inputFecha, inputHora } from "@/lib/time";

export const metadata: Metadata = { title: "Editar evento" };

type Props = { params: Promise<{ id: string }> };

export default function PaginaEditar({ params }: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Props) {
  const yo = await requerirUsuario();
  const { id } = await params;
  const [evento, personas] = await Promise.all([obtenerEvento(id, yo.grupo_id), listarUsuarios(yo.grupo_id)]);
  if (!evento) notFound();
  if (!puedeGestionarEvento(evento, yo)) redirect(`/e/${id}`);

  return (
    <>
      <Titulo volver={{ href: `/e/${id}`, texto: "Volver" }}>Editar</Titulo>
      <FormEvento
        textoBoton="Guardar cambios"
        personas={personas}
        valores={{
          id: evento.id,
          tipo: evento.tipo,
          anfitrion_id: evento.anfitrion_id,
          organizador_id: evento.organizador_id ?? evento.creado_por,
          // Una salida sin anfitrión no tenía previa
          hay_previa: evento.tipo === "salida" ? !!evento.anfitrion_id : true,
          hora_boliche: evento.hora_boliche ? inputHora(evento.hora_boliche) : null,
          subtipo: evento.subtipo,
          titulo: evento.titulo,
          lugar: evento.lugar,
          fecha: inputFecha(evento.hora_citada),
          hora: inputHora(evento.hora_citada),
          fecha_fin: evento.fecha_fin ? inputFecha(evento.fecha_fin) : null,
          usa_qr: evento.usa_qr,
          notas: evento.notas,
          invitados: evento.invitaciones.map((i) => i.user_id),
          cumpleaneros: evento.cumpleaneros,
        }}
      />
    </>
  );
}

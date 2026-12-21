import type { Metadata } from "next";
import { Suspense } from "react";
import { FormEvento } from "@/components/FormEvento";
import { Cargando, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { diaDeSemana, inputFecha, sumarDias } from "@/lib/time";

export const metadata: Metadata = { title: "Nueva juntada" };

export default function PaginaNuevo() {
  return (
    <>
      <Titulo volver={{ href: "/eventos", texto: "Eventos" }}>Nueva juntada</Titulo>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const yo = await requerirUsuario();
  const personas = await listarUsuarios(yo.grupo_id);
  // Por defecto: el próximo viernes a las 21:30, en lo de quien la crea
  const hoy = new Date();
  const hastaViernes = (5 - diaDeSemana(hoy) + 7) % 7;

  return (
    <FormEvento
      textoBoton="Crear y avisar"
      personas={personas}
      valores={{
        tipo: "casa",
        anfitrion_id: yo.id,
        organizador_id: yo.id,
        hay_previa: true,
        hora_boliche: null,
        subtipo: null,
        titulo: null,
        lugar: null,
        fecha: inputFecha(sumarDias(hoy, hastaViernes)),
        hora: "21:30",
        fecha_fin: null,
        usa_qr: true,
        notas: null,
        invitados: personas.map((p) => p.id),
        cumpleaneros: [],
      }}
    />
  );
}

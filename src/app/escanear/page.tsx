import type { Metadata } from "next";
import { Suspense } from "react";
import { requerirUsuario } from "@/lib/auth";
import { esUuid, obtenerEvento } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios, titulo } from "@/lib/eventos-ui";
import { Escaner } from "./Escaner";

export const metadata: Metadata = { title: "Escanear QR" };

type Props = { searchParams: Promise<{ evento?: string }> };

export default function PaginaEscanear(props: Props) {
  return (
    <main className="fixed inset-0 bg-black text-white">
      <Suspense fallback={null}>
        <Contenido {...props} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const { evento: eventoId } = await searchParams;
  const evento = eventoId && esUuid(eventoId) ? await obtenerEvento(eventoId, yo.grupo_id) : null;
  const nombre = evento ? titulo(evento, mapaUsuarios(await listarUsuarios(yo.grupo_id, { incluirInactivos: true }))) : null;
  return <Escaner titulo={nombre} volver={evento ? `/e/${evento.id}` : "/"} />;
}

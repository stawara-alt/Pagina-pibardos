import type { Metadata } from "next";
import { Palitos } from "@/components/Palitos";
import { Hoja, Titulo } from "@/components/ui";

export const metadata: Metadata = { title: "Números" };

export default function PaginaEstadisticas() {
  return (
    <>
      <Titulo>Números</Titulo>
      <Hoja className="p-5">
        <Palitos n={7} className="text-tinta" etiqueta="Conteo" />
        <p className="mt-3 font-display text-2xl font-bold">Se están anotando los tantos</p>
        <p className="mt-1 text-apagado">
          Acá van a estar las estadísticas del año: quién puso más veces casa, el más impuntual, el que apaga la luz y el
          resumen para compartir en el grupo.
        </p>
      </Hoja>
    </>
  );
}

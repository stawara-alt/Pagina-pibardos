import type { Metadata } from "next";
import { Suspense } from "react";
import { crearPersona } from "@/app/acciones/usuarios";
import { CamposPersona } from "@/components/CamposPersona";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Titulo } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Sumar persona" };

export default function PaginaNuevaPersona() {
  return (
    <>
      <Titulo volver={{ href: "/admin", texto: "Admin" }}>Sumar persona</Titulo>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  await requerirAdmin();
  return (
    <FormConAccion accion={crearPersona} textoBoton="Sumar al grupo" textoEnviando="Sumando…">
      <CamposPersona conPin />
      <p className="-mt-2 text-sm text-apagado">Pasale el PIN por privado. Después lo puede cambiar desde su perfil.</p>
      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-linea bg-hoja p-3">
        <input type="checkbox" name="rol" value="admin" className="size-5 accent-tinta" />
        <span className="font-bold">Que también sea admin</span>
      </label>
    </FormConAccion>
  );
}

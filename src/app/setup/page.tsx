import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { configurarPrimerAdmin } from "@/app/acciones/sesion";
import { CamposPersona } from "@/components/CamposPersona";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Titulo } from "@/components/ui";
import { hayUsuarios } from "@/lib/datos/usuarios";

export const metadata: Metadata = { title: "Primera vez" };

export default function PaginaSetup() {
  return (
    <main className="mx-auto max-w-md px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-10">
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  await connection();
  if (await hayUsuarios()) redirect("/login");
  return (
    <>
      <Titulo>Arranquemos</Titulo>
      <p className="mb-6 text-apagado">
        Todavía no hay nadie cargado. Creá tu cuenta: vas a ser el admin y después sumás al resto del grupo desde
        Vos &gt; Admin.
      </p>
      <FormConAccion accion={configurarPrimerAdmin} textoBoton="Crear mi cuenta" textoEnviando="Creando…">
        <CamposPersona conPin />
      </FormConAccion>
    </>
  );
}

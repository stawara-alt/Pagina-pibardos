import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { crearGrupo } from "@/app/acciones/sesion";
import { CamposPersona } from "@/components/CamposPersona";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Subtitulo, Titulo } from "@/components/ui";
import { usuarioActual } from "@/lib/auth";
import { CampoCodigo } from "./CampoCodigo";

export const metadata: Metadata = { title: "Crear un grupo" };

export default function PaginaCrear() {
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
  const yo = await usuarioActual();
  return (
    <>
      <Titulo volver={{ href: "/login", texto: "Entrar a un grupo" }}>Crear un grupo</Titulo>
      <p className="-mt-2 mb-5 text-apagado">
        Para registrar las juntadas de tu grupo de amigos. Vos vas a ser el admin: los demás entran con el código, piden entrar y vos los aprobás.
      </p>
      {yo && (
        <p className="mb-5 rounded-xl border border-linea bg-tinta-50 px-4 py-3 text-sm font-semibold text-tinta-oscura">
          Ya estás adentro de un grupo. Si creás otro, vas a salir de ese en este celular (podés volver con su código).
        </p>
      )}
      <FormConAccion accion={crearGrupo} textoBoton="Crear el grupo" textoEnviando="Creando…">
        <div>
          <Etiqueta htmlFor="crear-nombre_grupo">Nombre del grupo</Etiqueta>
          <input id="crear-nombre_grupo" name="nombre_grupo" required maxLength={30} className="campo" autoComplete="off" />
        </div>
        <CampoCodigo />
        <Subtitulo>Tu cuenta</Subtitulo>
        <CamposPersona conPin />
      </FormConAccion>
      <p className="mt-6 text-center text-sm text-apagado">
        ¿Tu grupo ya existe?{" "}
        <Link href="/login" className="font-bold text-tinta">
          Entrá con el código
        </Link>
      </p>
    </>
  );
}

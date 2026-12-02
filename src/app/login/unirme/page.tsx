import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CamposPersona } from "@/components/CamposPersona";
import { Cargando, Titulo } from "@/components/ui";
import { leerCookieGrupo, usuarioActual } from "@/lib/auth";
import { grupoPorCodigo } from "@/lib/datos/grupos";
import { urlBase } from "@/lib/url";
import { FormPedido } from "./FormPedido";

export const metadata: Metadata = { title: "Pedir entrar" };

export default function PaginaUnirme() {
  return (
    <main className="mx-auto max-w-md px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-10">
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  if (await usuarioActual()) redirect("/");
  const codigo = await leerCookieGrupo();
  const grupo = codigo ? await grupoPorCodigo(codigo) : null;
  if (!grupo) redirect("/login");
  const base = await urlBase();

  return (
    <>
      <Titulo volver={{ href: "/login", texto: "Volver a la lista" }}>Pedir entrar</Titulo>
      <p className="-mt-2 mb-5 text-apagado">
        Cargá tus datos y elegí tu PIN. Un admin de <strong className="text-texto">{grupo.nombre}</strong> te aprueba y listo.
      </p>
      <FormPedido grupo={grupo.nombre} base={base}>
        <CamposPersona conPin />
      </FormPedido>
    </>
  );
}

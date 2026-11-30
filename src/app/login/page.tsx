import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/ui";
import { usuarioActual } from "@/lib/auth";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { hayUsuarios, listarUsuarios } from "@/lib/datos/usuarios";
import { rutaSegura } from "@/lib/rutas";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ next?: string }> };

export default function PaginaLogin({ searchParams }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-10">
      <Suspense fallback={<Cargando lineas={2} />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: Props) {
  const { next } = await searchParams;
  const destino = rutaSegura(next);
  if (await usuarioActual()) redirect(destino);
  if (!(await hayUsuarios())) redirect("/setup");

  const [usuarios, config] = await Promise.all([listarUsuarios(), obtenerConfiguracion()]);
  // Solo lo necesario para la lista: nada de teléfonos ni cumpleaños para quien no entró.
  const personas = usuarios.map(({ id, nombre, apodo, color, foto_version }) => ({ id, nombre, apodo, color, foto_version }));

  return <FormLogin personas={personas} next={destino} grupo={config.nombre_grupo} />;
}

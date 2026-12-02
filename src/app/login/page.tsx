import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/ui";
import { leerCookieGrupo, usuarioActual } from "@/lib/auth";
import { grupoDeEvento, grupoPorCodigo, type GrupoPublico } from "@/lib/datos/grupos";
import { listarPendientes, listarUsuarios } from "@/lib/datos/usuarios";
import { rutaSegura } from "@/lib/rutas";
import { urlBase } from "@/lib/url";
import { EntrarConCodigo } from "./EntrarConCodigo";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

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
  const { next, error } = await searchParams;
  const destino = rutaSegura(next);
  if (await usuarioActual()) redirect(destino);

  // ¿De qué grupo? Si viene de un link de una juntada (o de un QR), del grupo de esa juntada;
  // si no, del grupo que se usó la última vez en este celular.
  let grupo: GrupoPublico | null = null;
  const deEvento = /^\/e\/([0-9a-f-]{36})(\/|$|\?)/i.exec(destino);
  if (deEvento) grupo = await grupoDeEvento(deEvento[1]);
  if (!grupo) {
    const codigo = await leerCookieGrupo();
    if (codigo) grupo = await grupoPorCodigo(codigo);
  }

  if (!grupo) return <EntrarConCodigo next={destino} codigoInvalido={error === "codigo"} />;

  const [usuarios, pedidos, base] = await Promise.all([listarUsuarios(grupo.id), listarPendientes(grupo.id), urlBase()]);
  // Solo lo necesario para la lista: nada de teléfonos ni cumpleaños para quien no entró.
  const personas = usuarios.map(({ id, nombre, apodo, color, foto_version }) => ({ id, nombre, apodo, color, foto_version }));
  const pendientes = pedidos.map(({ id, nombre, apodo, color, foto_version }) => ({ id, nombre, apodo, color, foto_version }));
  const admins = usuarios.filter((u) => u.rol === "admin").map((u) => u.id);
  return <FormLogin personas={personas} pendientes={pendientes} admins={admins} base={base} next={destino} grupo={grupo.nombre} codigo={grupo.codigo} />;
}

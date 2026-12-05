import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { salirYEntrarA, sumarmeAGrupo } from "@/app/acciones/grupos";
import { FormPedido } from "@/app/login/unirme/FormPedido";
import { BotonPasarAGrupo } from "@/components/BotonPasarAGrupo";
import { CampoPinVinculado } from "@/components/CampoPinVinculado";
import { CamposPersona } from "@/components/CamposPersona";
import { Cargando, Hoja, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { normalizarCodigo } from "@/lib/codigo-grupo";
import { grupoPorCodigo } from "@/lib/datos/grupos";
import { misPerfiles } from "@/lib/datos/usuarios";
import { urlBase } from "@/lib/url";
import { linkWhatsApp } from "@/lib/whatsapp/mensajes";

export const metadata: Metadata = { title: "Sumarme a un grupo" };

type Props = { searchParams: Promise<{ codigo?: string }> };

export default function PaginaUnirme(props: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const codigo = normalizarCodigo((await searchParams).codigo);
  const grupo = codigo ? await grupoPorCodigo(codigo) : null;
  if (!grupo) notFound();
  const [perfiles, base] = await Promise.all([misPerfiles(yo.cuenta_id!), urlBase()]);
  const ahi = perfiles.find((p) => p.grupo_id === grupo.id);

  if (ahi) {
    return (
      <>
        <Titulo volver={{ href: "/grupos", texto: "Tus grupos" }}>{grupo.nombre}</Titulo>
        {ahi.id === yo.id ? (
          <p className="text-lg">Ya estás adentro de {grupo.nombre}.</p>
        ) : ahi.pendiente ? (
          <div className="space-y-4">
            <p className="text-lg">
              Tu pedido para entrar a <strong>{grupo.nombre}</strong> como {ahi.apodo || ahi.nombre} les llegó a los admins. Cuando te
              aprueben, lo vas a ver en Tus grupos y pasás sin volver a poner el PIN.
            </p>
            <a
              href={linkWhatsApp(
                `¡Hola! Soy ${ahi.apodo || ahi.nombre}: pedí entrar a ${grupo.nombre} en Juntadas. ¿Me aprobás? Se hace acá: ${base}/admin`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={`${clasesBoton.whatsapp} w-full`}
            >
              Avisarle a un admin por WhatsApp
            </a>
            <Link href="/grupos" className={`${clasesBoton.secundario} w-full`}>
              Volver a tus grupos
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-4 text-lg">Ya estás en {grupo.nombre}.</p>
            <BotonPasarAGrupo id={ahi.id} grupo={grupo.nombre} texto={`Entrar a ${grupo.nombre}`} grande />
          </>
        )}
      </>
    );
  }

  return (
    <>
      <Titulo volver={{ href: "/grupos", texto: "Tus grupos" }}>Sumarme a {grupo.nombre}</Titulo>

      <Hoja className="mb-6 p-4">
        <p className="font-semibold">¿Ya estás en {grupo.nombre} con otra cuenta?</p>
        <p className="mt-1 text-sm text-apagado">Juntala con esta y pasás de un grupo al otro sin volver a entrar.</p>
        <Link href={`/grupos/vincular?codigo=${grupo.codigo}`} className={`${clasesBoton.secundario} mt-3 w-full`}>
          Ya estoy en {grupo.nombre}
        </Link>
      </Hoja>

      <Subtitulo>Soy nuevo en {grupo.nombre}</Subtitulo>
      <p className="mb-4 text-sm text-apagado">
        Ya pusimos tus datos: cambiá lo que quieras para este grupo (por ejemplo, el apodo con el que te conocen ahí). Un admin te
        aprueba y listo.
      </p>
      <FormPedido grupo={grupo.nombre} base={base} accion={sumarmeAGrupo} volver={{ href: "/grupos", texto: "Volver a tus grupos" }}>
        <input type="hidden" name="codigo" value={grupo.codigo} />
        <CamposPersona
          valores={{
            id: yo.id,
            nombre: yo.nombre,
            apodo: yo.apodo,
            color: yo.color,
            foto_version: yo.foto_version,
            telefono: yo.telefono,
            cumple: yo.cumple,
          }}
        />
        <CampoPinVinculado />
      </FormPedido>

      <form action={salirYEntrarA} className="mt-8 border-t border-linea pt-4 text-center">
        <input type="hidden" name="codigo" value={grupo.codigo} />
        <button type="submit" className="min-h-11 text-sm font-semibold text-tinta">
          ¿No sos {yo.apodo || yo.nombre}? Salir y entrar a {grupo.nombre}
        </button>
      </form>
    </>
  );
}

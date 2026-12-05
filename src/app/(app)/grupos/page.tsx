import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buscarGrupo } from "@/app/acciones/grupos";
import { Avatar } from "@/components/Avatar";
import { BotonPasarAGrupo } from "@/components/BotonPasarAGrupo";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Hoja, Mensaje, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { misPerfiles } from "@/lib/datos/usuarios";
import { nombreCorto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Tus grupos" };

type Props = { searchParams: Promise<{ vinculado?: string }> };

export default function PaginaGrupos(props: Props) {
  return (
    <>
      <Titulo>Tus grupos</Titulo>
      <Suspense fallback={<Cargando />}>
        <Contenido {...props} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const { vinculado } = await searchParams;
  const perfiles = await misPerfiles(yo.cuenta_id!);

  return (
    <>
      {vinculado && (
        <div className="mb-4">
          <Mensaje tipo="ok">Listo: {vinculado} ya está entre tus grupos.</Mensaje>
        </div>
      )}
      <p className="-mt-2 mb-4 text-apagado">
        En cada grupo tenés tu perfil (nombre, foto y puntos de ese grupo). Pasás de uno a otro sin volver a entrar.
      </p>
      <ul className="space-y-3">
        {perfiles.map((p) => {
          const actual = p.id === yo.id;
          return (
            <li key={p.id}>
              <Hoja className={`flex items-center gap-3 px-4 py-3 ${actual ? "border-tinta" : ""}`}>
                <Avatar persona={p} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-2xl leading-tight font-bold">{p.grupo_nombre}</p>
                  <p className="text-sm text-apagado">
                    Sos {nombreCorto(p)}
                    {p.rol === "admin" ? " (admin)" : ""}, código {p.grupo_codigo}
                  </p>
                </div>
                {actual ? (
                  <span className="rounded-full bg-tinta-50 px-3 py-1 text-sm font-bold text-tinta">Estás acá</span>
                ) : p.pendiente ? (
                  <span className="rounded-full bg-talvez-50 px-3 py-1 text-right text-xs font-bold text-texto">Esperando aprobación</span>
                ) : !p.activo ? (
                  <span className="text-xs font-semibold text-apagado">Desactivado</span>
                ) : (
                  <BotonPasarAGrupo id={p.id} grupo={p.grupo_nombre} />
                )}
              </Hoja>
            </li>
          );
        })}
      </ul>

      <Subtitulo>Sumarme a otro grupo</Subtitulo>
      <FormConAccion accion={buscarGrupo} textoBoton="Seguir">
        <div>
          <Etiqueta htmlFor="grupos-codigo" ayuda="Te lo pasa alguien del grupo (o abrí el link que te mandaron).">
            Código del grupo
          </Etiqueta>
          <input
            id="grupos-codigo"
            name="codigo"
            required
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="campo font-display text-2xl font-bold tracking-widest uppercase"
          />
        </div>
      </FormConAccion>

      <Link href="/crear" className={`${clasesBoton.secundario} mt-6 w-full`}>
        Crear un grupo nuevo
      </Link>
    </>
  );
}

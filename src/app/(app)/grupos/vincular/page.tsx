import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { vincularPerfil } from "@/app/acciones/grupos";
import { Avatar } from "@/components/Avatar";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { normalizarCodigo } from "@/lib/codigo-grupo";
import { grupoPorCodigo } from "@/lib/datos/grupos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { nombreCorto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Juntar cuentas" };

type Props = { searchParams: Promise<{ codigo?: string }> };

export default function PaginaVincular(props: Props) {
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
  const personas = (await listarUsuarios(grupo.id)).filter((u) => u.cuenta_id !== yo.cuenta_id);

  return (
    <>
      <Titulo volver={{ href: `/grupos/unirme?codigo=${grupo.codigo}`, texto: "Volver" }}>Ya estoy en {grupo.nombre}</Titulo>
      <p className="-mt-2 mb-5 text-apagado">
        Elegí tu nombre en {grupo.nombre} y poné el PIN que usás ahí. Desde ese momento lo ves en Tus grupos.
      </p>
      <FormConAccion accion={vincularPerfil} textoBoton="Juntar cuentas" textoEnviando="Juntando…">
        <input type="hidden" name="codigo" value={grupo.codigo} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">¿Quién sos en {grupo.nombre}?</legend>
          <div className="grid grid-cols-2 gap-2">
            {personas.map((p) => (
              <label
                key={p.id}
                className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-linea bg-hoja px-3 font-semibold has-checked:border-tinta has-checked:bg-tinta has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-tinta/40"
              >
                <input type="radio" name="persona" value={p.id} required className="sr-only" />
                <Avatar persona={p} tamanio="sm" />
                <span className="truncate">{nombreCorto(p)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Etiqueta htmlFor="vincular-pin">Tu PIN de {grupo.nombre}</Etiqueta>
          <input
            id="vincular-pin"
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            required
            autoComplete="off"
            className="campo text-center text-2xl tracking-[0.5em]"
          />
        </div>
      </FormConAccion>
    </>
  );
}

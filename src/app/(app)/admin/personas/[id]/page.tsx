import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cerrarSesionesPersona, editarPersona, ponerPinNuevo } from "@/app/acciones/usuarios";
import { CamposPersona } from "@/components/CamposPersona";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Hoja, Mensaje, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth";
import { esUuid } from "@/lib/datos/eventos";
import { usuarioPorId } from "@/lib/datos/usuarios";
import { nombreCorto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Editar persona" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ sesiones?: string; pin?: string }> };

export default function PaginaPersona(props: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}

async function Contenido({ params, searchParams }: Props) {
  const yo = await requerirAdmin();
  const { id } = await params;
  const { sesiones, pin } = await searchParams;
  const p = esUuid(id) ? await usuarioPorId(id, yo.grupo_id) : null;
  if (!p) notFound();

  return (
    <>
      <Titulo volver={{ href: "/admin", texto: "Admin" }}>{nombreCorto(p)}</Titulo>
      {sesiones === "cerradas" && (
        <div className="mb-4">
          <Mensaje tipo="ok">Listo: se cerró su sesión en todos los dispositivos.</Mensaje>
        </div>
      )}
      {pin === "olvidado" && (
        <Hoja className="mb-6 border-talvez/50 p-4">
          <p className="font-display text-2xl font-bold">{nombreCorto(p)} se olvidó el PIN</p>
          <p className="mb-4 text-sm text-apagado">Ponele uno nuevo y pasáselo. Con eso ya entra.</p>
          <FormConAccion accion={ponerPinNuevo} textoBoton="Poner PIN nuevo" textoEnviando="Guardando…">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Etiqueta htmlFor="olvido-pin">PIN nuevo</Etiqueta>
                <input id="olvido-pin" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
              </div>
              <div>
                <Etiqueta htmlFor="olvido-pin2">Repetilo</Etiqueta>
                <input id="olvido-pin2" name="pin2" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
              </div>
            </div>
          </FormConAccion>
        </Hoja>
      )}
      <FormConAccion accion={editarPersona} textoBoton="Guardar">
        <input type="hidden" name="id" value={p.id} />
        <CamposPersona valores={p} />

        <fieldset className="space-y-3 rounded-xl border border-linea bg-hoja p-4">
          <legend className="px-1 text-sm font-bold">Acceso</legend>
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="activo" defaultChecked={p.activo} className="size-5 accent-tinta" />
            <span>
              <span className="block font-bold">Activo</span>
              <span className="block text-sm text-apagado">Si lo desactivás no puede entrar ni aparece para invitar. Sus datos quedan.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="rol" value="admin" defaultChecked={p.rol === "admin"} className="size-5 accent-tinta" />
            <span className="font-bold">Admin</span>
          </label>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm font-bold">Cambiarle el PIN</legend>
          <p className="mb-2 text-xs text-apagado">Dejalo vacío para no cambiarlo. Sirve si se lo olvidó o quedó bloqueado. Después pasale el PIN nuevo: lo puede cambiar desde Vos.</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Etiqueta htmlFor="persona-pin">PIN nuevo</Etiqueta>
              <input id="persona-pin" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
            </div>
            <div>
              <Etiqueta htmlFor="persona-pin2">Repetilo</Etiqueta>
              <input id="persona-pin2" name="pin2" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} className="campo text-center tracking-[0.5em]" autoComplete="new-password" />
            </div>
          </div>
        </fieldset>
      </FormConAccion>

      <Subtitulo>Sesiones</Subtitulo>
      <form action={cerrarSesionesPersona}>
        <input type="hidden" name="id" value={p.id} />
        <p className="mb-3 text-sm text-apagado">Por si perdió el celular: lo saca de la app en todos lados hasta que vuelva a poner el PIN.</p>
        <button type="submit" className={`${clasesBoton.peligro} w-full`}>
          Cerrar todas sus sesiones
        </button>
      </form>
    </>
  );
}

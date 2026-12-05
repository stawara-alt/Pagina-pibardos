import Link from "next/link";
import { BotonPasarAGrupo } from "./BotonPasarAGrupo";
import { clasesBoton } from "./ui";
import type { GrupoPublico } from "@/lib/datos/grupos";
import type { PerfilMio } from "@/lib/datos/usuarios";

/**
 * Se abrió una juntada (o se escaneó su QR) de un grupo distinto al que estás usando.
 * Si también estás en ese grupo: botón para pasar y seguir donde ibas. Si no: sumarse.
 */
export function JuntadaDeOtroGrupo({
  grupo,
  perfil,
  siguiente,
  porQR = false,
}: {
  grupo: GrupoPublico;
  perfil: PerfilMio | undefined;
  siguiente: string;
  porQR?: boolean;
}) {
  const que = porQR ? "Ese QR es" : "Esta juntada es";
  return (
    <div className="mx-auto max-w-sm pt-10 text-center">
      <p className="font-display text-4xl leading-none font-extrabold">
        {que} de {grupo.nombre}
      </p>
      {perfil && perfil.activo && !perfil.pendiente ? (
        <>
          <p className="mt-3 text-apagado">Estás usando otro de tus grupos. Pasá a {grupo.nombre} para seguir.</p>
          <div className="mt-6">
            <BotonPasarAGrupo id={perfil.id} grupo={grupo.nombre} next={siguiente} texto={`Pasar a ${grupo.nombre}`} grande />
          </div>
        </>
      ) : perfil?.pendiente ? (
        <p className="mt-3 text-apagado">Pediste entrar a {grupo.nombre}: cuando un admin te apruebe, la vas a poder ver.</p>
      ) : (
        <>
          <p className="mt-3 text-apagado">No estás en {grupo.nombre} con esta cuenta.</p>
          <Link href={`/grupos/unirme?codigo=${grupo.codigo}`} className={`${clasesBoton.primario} mt-6 w-full`}>
            Sumarme a {grupo.nombre}
          </Link>
        </>
      )}
    </div>
  );
}

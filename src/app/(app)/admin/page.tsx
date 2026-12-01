import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { guardarConfig } from "@/app/acciones/usuarios";
import { Avatar } from "@/components/Avatar";
import { FormConAccion } from "@/components/FormConAccion";
import { Cargando, Etiqueta, Hoja, Subtitulo, Titulo, clasesBoton } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth";
import { obtenerConfiguracion } from "@/lib/datos/configuracion";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { nombreCorto } from "@/lib/tipos";
import { urlBase } from "@/lib/url";
import { linkWhatsApp } from "@/lib/whatsapp/mensajes";

export const metadata: Metadata = { title: "Admin" };

export default function PaginaAdmin() {
  return (
    <>
      <Titulo volver={{ href: "/perfil", texto: "Tu perfil" }}>Admin</Titulo>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

function CampoNumero({ id, etiqueta, ayuda, valor, unidad }: { id: string; etiqueta: string; ayuda: string; valor: number; unidad: string }) {
  return (
    <div>
      <Etiqueta htmlFor={id} ayuda={ayuda}>
        {etiqueta}
      </Etiqueta>
      <div className="flex items-center gap-2">
        <input id={id} name={id} type="number" inputMode="numeric" min={0} required defaultValue={valor} className="campo w-28" />
        <span className="text-apagado">{unidad}</span>
      </div>
    </div>
  );
}

async function Contenido() {
  const yo = await requerirAdmin();
  const [personas, config, base] = await Promise.all([
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    obtenerConfiguracion(yo.grupo_id),
    urlBase(),
  ]);
  const linkGrupo = `${base}/g/${config.codigo}`;
  const adminsActivos = personas.filter((p) => p.activo && p.rol === "admin").length;
  const invitacion = `Sumate a la app de juntadas de ${config.nombre_grupo} 🍻\nEntrá acá: ${linkGrupo}\n(o escribí el código ${config.codigo})`;

  return (
    <>
      <Hoja className="p-4">
        <p className="text-sm text-apagado">Código para entrar al grupo</p>
        <p className="font-display text-5xl leading-none font-extrabold tracking-[0.12em]">{config.codigo}</p>
        <p className="mt-2 text-sm break-all text-apagado">{linkGrupo}</p>
        <a
          href={linkWhatsApp(invitacion)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${clasesBoton.whatsapp} mt-3 w-full`}
        >
          Mandar el link al grupo
        </a>
      </Hoja>

      <Subtitulo
        extra={
          <Link href="/admin/personas/nueva" className="font-bold text-tinta">
            Sumar persona
          </Link>
        }
      >
        Personas ({personas.filter((p) => p.activo).length})
      </Subtitulo>
      {adminsActivos === 1 && (
        <p className="mb-3 rounded-xl border border-talvez/40 bg-talvez-50 px-4 py-3 text-sm">
          <strong>Sos el único admin.</strong> Si te olvidás el PIN, nadie te lo puede cambiar desde la app. Conviene que haya otro: entrá a
          una persona y marcá &ldquo;Admin&rdquo;.
        </p>
      )}
      <Hoja>
        <ul className="divide-y divide-linea">
          {personas.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/personas/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-papel/60">
                <Avatar persona={p} className={p.activo ? "" : "opacity-40"} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-bold ${p.activo ? "" : "text-apagado"}`}>{nombreCorto(p)}</p>
                  <p className="truncate text-sm text-apagado">
                    {p.nombre}
                    {!p.telefono && <span className="ml-2 text-talvez">sin WhatsApp</span>}
                  </p>
                </div>
                {p.rol === "admin" && <span className="rounded-full bg-tinta-50 px-2.5 py-1 text-xs font-bold text-tinta">Admin</span>}
                {!p.activo && <span className="rounded-full bg-papel px-2.5 py-1 text-xs font-bold text-apagado">Inactivo</span>}
              </Link>
            </li>
          ))}
        </ul>
      </Hoja>

      <Subtitulo>Configuración</Subtitulo>
      <FormConAccion accion={guardarConfig} textoBoton="Guardar configuración">
        <div>
          <Etiqueta htmlFor="config-nombre_grupo">Nombre del grupo</Etiqueta>
          <input id="config-nombre_grupo" name="nombre_grupo" required maxLength={30} defaultValue={config.nombre_grupo} className="campo" />
        </div>
        <div>
          <Etiqueta htmlFor="config-codigo" ayuda="Si lo cambiás, el código y el link viejos dejan de funcionar.">
            Código para entrar
          </Etiqueta>
          <input
            id="config-codigo"
            name="codigo"
            required
            minLength={2}
            maxLength={12}
            defaultValue={config.codigo}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            className="campo w-48 font-display text-2xl font-extrabold tracking-[0.15em] uppercase"
          />
        </div>
        <CampoNumero
          id="tolerancia_min"
          etiqueta="Tolerancia de llegada"
          ayuda="Hasta esta tardanza cuenta como puntual (el promedio usa la tardanza real)."
          valor={config.tolerancia_min}
          unidad="minutos"
        />
        <CampoNumero
          id="umbral_salida_min"
          etiqueta="Irse antes"
          ayuda="Si alguien se va más de esto antes del pinche, cuenta como que se fue antes."
          valor={config.umbral_salida_min}
          unidad="minutos"
        />
        <CampoNumero
          id="horas_aviso_pinche"
          etiqueta="Aviso para cerrar la juntada"
          ayuda="Si nadie marcó que pinchó, se le avisa al creador pasadas estas horas desde la hora citada."
          valor={config.horas_aviso_pinche}
          unidad="horas"
        />
        <CampoNumero
          id="horas_ultimo_momento"
          etiqueta="Bajarse a último momento"
          ayuda="Pasar de Voy a No voy dentro de estas horas antes de la hora citada."
          valor={config.horas_ultimo_momento}
          unidad="horas"
        />
      </FormConAccion>

      <Link href="/admin/personas/nueva" className={`${clasesBoton.secundario} mt-8 w-full`}>
        Sumar a alguien al grupo
      </Link>
    </>
  );
}

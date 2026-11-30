import { Avatar } from "./Avatar";
import { clasesBoton } from "./ui";
import { mensajeInvitacion, mensajeRecordatorio, type DatosAviso } from "@/lib/whatsapp/mensajes";
import { obtenerNotifier, type ResultadoEnvio } from "@/lib/whatsapp/notifier";
import { nombreCorto, type Usuario } from "@/lib/tipos";

const IconoWa = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
    <path d="M12 2.2a9.7 9.7 0 0 0-8.3 14.8L2.3 21.8l4.9-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7c-1.5 0-3-.4-4.2-1.2l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.6.3 2.7 2.7 0 0 0-.9 2c0 1.2.9 2.4 1 2.5.1.2 1.7 2.7 4.2 3.8 1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.2l-.5-.3Z" />
  </svg>
);

function LinkPersona({ persona, resultado, texto }: { persona: Usuario; resultado: ResultadoEnvio; texto: string }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Avatar persona={persona} tamanio="sm" />
      <span className="min-w-0 flex-1 truncate font-semibold">{nombreCorto(persona)}</span>
      {resultado.modo === "link" ? (
        <a
          href={resultado.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1f8f4e] px-3 text-sm font-bold text-white"
        >
          <IconoWa />
          {texto}
        </a>
      ) : resultado.modo === "sin_telefono" ? (
        <span className="text-sm text-apagado">Sin teléfono</span>
      ) : (
        <span className="text-sm text-voy">Enviado</span>
      )}
    </li>
  );
}

export async function AvisosWhatsApp({
  aviso,
  invitados,
  sinResponder,
  destacado = false,
}: {
  aviso: DatosAviso;
  invitados: Usuario[];
  sinResponder: Usuario[];
  destacado?: boolean;
}) {
  const notifier = obtenerNotifier();
  const alGrupo = await notifier.enviar({ tipo: "grupo" }, mensajeInvitacion(aviso));
  const individuales = await Promise.all(
    invitados.map(async (u) => ({
      u,
      r: await notifier.enviar({ tipo: "persona", nombre: u.nombre, telefono: u.telefono }, mensajeInvitacion(aviso, u)),
    })),
  );
  const recordatorios = await Promise.all(
    sinResponder.map(async (u) => ({
      u,
      r: await notifier.enviar({ tipo: "persona", nombre: u.nombre, telefono: u.telefono }, mensajeRecordatorio(aviso, u)),
    })),
  );

  return (
    <div className={`rounded-2xl border p-4 ${destacado ? "border-[#1f8f4e] bg-[#e9f6ee]" : "border-linea bg-hoja"}`}>
      {destacado && <p className="mb-3 font-bold">Listo, quedó creado. Ahora avisale al grupo:</p>}
      {alGrupo.modo === "link" && (
        <a href={alGrupo.url} target="_blank" rel="noopener noreferrer" className={`${clasesBoton.whatsapp} w-full`}>
          <IconoWa />
          Mandar al grupo de WhatsApp
        </a>
      )}

      <details className="group mt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-tinta">
          Mandar uno por uno
          <span className="transition-transform group-open:rotate-180" aria-hidden>
            ▾
          </span>
        </summary>
        <ul className="divide-y divide-linea">
          {individuales.map(({ u, r }) => (
            <LinkPersona key={u.id} persona={u} resultado={r} texto="Mandar" />
          ))}
        </ul>
      </details>

      {recordatorios.length > 0 && (
        <details className="group mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-tinta">
            Recordar a los que no respondieron ({recordatorios.length})
            <span className="transition-transform group-open:rotate-180" aria-hidden>
              ▾
            </span>
          </summary>
          <ul className="divide-y divide-linea">
            {recordatorios.map(({ u, r }) => (
              <LinkPersona key={u.id} persona={u} resultado={r} texto="Recordar" />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

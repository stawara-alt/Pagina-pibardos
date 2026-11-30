import Link from "next/link";
import type { EventoResumen } from "@/lib/datos/eventos";
import { emoji, etiquetaEstado, titulo } from "@/lib/eventos-ui";
import { diaAbreviado, diaDelMes, hora } from "@/lib/time";
import type { Usuario } from "@/lib/tipos";

const CHIP_RESPUESTA = {
  voy: { texto: "Vas", clase: "bg-voy-50 text-voy" },
  tal_vez: { texto: "Tal vez", clase: "bg-talvez-50 text-talvez" },
  no_voy: { texto: "No vas", clase: "bg-novoy-50 text-novoy" },
} as const;

export function FilaEvento({
  evento: e,
  usuarios,
  ahora,
  pasado = false,
}: {
  evento: EventoResumen;
  usuarios: Map<string, Usuario>;
  ahora: Date;
  pasado?: boolean;
}) {
  const estadoTexto = etiquetaEstado(e, ahora);
  // En los pasados, "Pinchó"/"Terminó" es lo normal: solo se muestra lo que llama la atención
  const estado = pasado && e.estado === "pinchado" ? null : estadoTexto;
  const cancelado = e.estado === "cancelado";

  let chip: { texto: string; clase: string } | null = null;
  if (pasado) {
    if (!cancelado && e.estoy_invitado) {
      chip = e.fui ? { texto: "Fuiste", clase: "bg-tinta-50 text-tinta" } : { texto: "Faltaste", clase: "bg-papel text-apagado" };
    }
  } else if (e.estoy_invitado && !cancelado) {
    chip = e.mi_respuesta
      ? CHIP_RESPUESTA[e.mi_respuesta]
      : { texto: "Respondé", clase: "border border-tinta text-tinta" };
  }

  return (
    <Link href={`/e/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-papel/60">
      <div className={`w-11 shrink-0 text-center ${cancelado ? "opacity-40" : ""}`}>
        <div className="font-display text-[2rem] leading-none font-extrabold">{diaDelMes(e.hora_citada)}</div>
        <div className="text-xs font-semibold text-apagado">{diaAbreviado(e.hora_citada)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <p className={`truncate font-bold ${cancelado ? "text-apagado line-through" : ""}`}>
          <span aria-hidden>{emoji(e)} </span>
          {titulo(e, usuarios)}
          {e.cumpleaneros.length > 0 && <span aria-label="con festejo de cumpleaños"> 🎂</span>}
        </p>
        <p className="text-sm text-apagado">
          {hora(e.hora_citada)} hs
          {estado && <span className="ml-2 font-semibold">{estado}</span>}
          {!pasado && !cancelado && <span className="ml-2">{e.van} van</span>}
          {pasado && !cancelado && <span className="ml-2">{e.fueron} fueron</span>}
        </p>
      </div>
      {chip && <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${chip.clase}`}>{chip.texto}</span>}
    </Link>
  );
}

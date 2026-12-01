import "server-only";
import type { OpcionEvento } from "@/components/FormGasto";
import type { EventoParaGasto } from "./datos/cuentas";
import { emoji, titulo } from "./eventos-ui";
import { diaMes, inputFecha } from "./time";
import type { Usuario } from "./tipos";

/** Juntadas para el selector del formulario de gastos: "🏠 28/11 · Juntada en lo de Facu". */
export function opcionesDeEventos(eventos: EventoParaGasto[], mapa: Map<string, Usuario>): OpcionEvento[] {
  return eventos.map((e) => ({
    id: e.id,
    etiqueta: `${emoji(e)} ${diaMes(e.hora_citada)} · ${titulo(e, mapa)}`,
    fecha: inputFecha(e.hora_citada),
    participantes: e.participantes,
  }));
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { FormGasto } from "@/components/FormGasto";
import { Cargando, Titulo } from "@/components/ui";
import { requerirUsuario } from "@/lib/auth";
import { opcionesDeEventos } from "@/lib/cuentas-ui";
import { eventosParaGasto } from "@/lib/datos/cuentas";
import { esUuid } from "@/lib/datos/eventos";
import { listarUsuarios } from "@/lib/datos/usuarios";
import { mapaUsuarios } from "@/lib/eventos-ui";
import { inputFecha } from "@/lib/time";

export const metadata: Metadata = { title: "Cargar un gasto" };

type Props = { searchParams: Promise<{ evento?: string }> };

export default function PaginaNuevoGasto(props: Props) {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido {...props} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: Props) {
  const yo = await requerirUsuario();
  const { evento } = await searchParams;
  const eventoPedido = evento && esUuid(evento) ? evento : null;
  const [todos, eventos] = await Promise.all([
    listarUsuarios(yo.grupo_id, { incluirInactivos: true }),
    eventosParaGasto(yo.grupo_id, eventoPedido),
  ]);
  const personas = todos.filter((u) => u.activo);
  const opciones = opcionesDeEventos(eventos, mapaUsuarios(todos));
  const elegido = eventoPedido ? opciones.find((o) => o.id === eventoPedido) : undefined;
  const activos = new Set(personas.map((p) => p.id));
  const participantes = elegido ? elegido.participantes.filter((id) => activos.has(id)) : [];
  const volver = elegido ? `/e/${elegido.id}` : "/cuentas";

  return (
    <>
      <Titulo volver={elegido ? { href: volver, texto: "La juntada" } : { href: "/cuentas", texto: "Cuentas" }}>
        Cargar un gasto
      </Titulo>
      <FormGasto
        textoBoton="Guardar gasto"
        personas={personas}
        eventos={opciones}
        volver={volver}
        valores={{
          descripcion: "",
          monto: "",
          pagado_por: yo.id,
          fecha: elegido?.fecha ?? inputFecha(new Date()),
          event_id: elegido?.id ?? null,
          participantes: participantes.length ? participantes : personas.map((p) => p.id),
          modo: "iguales",
          partes: {},
        }}
      />
    </>
  );
}

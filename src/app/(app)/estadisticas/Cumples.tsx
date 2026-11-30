import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Hoja } from "@/components/ui";
import type { Festejo } from "@/lib/datos/estadisticas";
import { titulo } from "@/lib/eventos-ui";
import { diaMes, inputFecha, proximoCumple } from "@/lib/time";
import { nombreCorto, type Usuario } from "@/lib/tipos";
import { cumpleLegible, partesCumple } from "@/lib/validacion";

type Estado =
  | { tipo: "festejado"; festejos: Festejo[] }
  | { tipo: "se-festeja"; festejos: Festejo[] }
  | { tipo: "no-festejado" }
  | { tipo: "falta"; dias: number };

export function Cumples({
  personas,
  festejos,
  anio,
  ahora,
  usuarios,
}: {
  personas: Usuario[];
  festejos: Festejo[];
  anio: number;
  ahora: Date;
  usuarios: Map<string, Usuario>;
}) {
  const hoy = inputFecha(ahora); // "AAAA-MM-DD" en hora argentina
  const anioHoy = Number(hoy.slice(0, 4));

  const lista = personas
    .filter((p) => p.cumple)
    .map((p) => {
      const { dia, mes } = partesCumple(p.cumple)!;
      const fechaEsteAnio = `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
      const suyos = festejos.filter((f) => f.user_id === p.id);
      let estado: Estado;
      if (suyos.length) {
        const pendiente = suyos.every((f) => f.estado === "programado" && f.hora_citada.getTime() > ahora.getTime());
        estado = { tipo: pendiente ? "se-festeja" : "festejado", festejos: suyos };
      } else if (anio < anioHoy || (anio === anioHoy && fechaEsteAnio < hoy)) {
        estado = { tipo: "no-festejado" };
      } else {
        estado = { tipo: "falta", dias: anio === anioHoy ? proximoCumple(p.cumple!, ahora).dias : Infinity };
      }
      return { p, mes, dia, estado };
    })
    .sort((a, b) => a.mes - b.mes || a.dia - b.dia);

  if (lista.length === 0) {
    return <p className="text-apagado">Nadie cargó su cumpleaños todavía. Se carga en Vos.</p>;
  }

  const festejados = lista.filter((x) => x.estado.tipo === "festejado").length;
  const pasados = lista.filter((x) => x.estado.tipo === "festejado" || x.estado.tipo === "no-festejado").length;

  return (
    <>
      <p className="mb-3 text-sm text-apagado">
        En {anio} se festejaron <strong className="text-texto">{festejados}</strong> de {pasados}{" "}
        {pasados === 1 ? "cumpleaños que ya pasó" : "cumpleaños que ya pasaron"}.
      </p>
      <Hoja>
        <ul className="divide-y divide-linea">
          {lista.map(({ p, estado }) => (
            <li key={p.id} className="flex items-start gap-3 px-4 py-3">
              <Avatar persona={p} />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{nombreCorto(p)}</p>
                <p className="text-sm text-apagado">{cumpleLegible(p.cumple!)}</p>
                {(estado.tipo === "festejado" || estado.tipo === "se-festeja") &&
                  estado.festejos.map((f) => (
                    <Link key={f.id} href={`/e/${f.id}`} className="block text-sm font-semibold text-tinta">
                      🎂 {titulo(f, usuarios)}, {diaMes(f.hora_citada)}
                    </Link>
                  ))}
              </div>
              <EtiquetaEstado estado={estado} />
            </li>
          ))}
        </ul>
      </Hoja>
    </>
  );
}

function EtiquetaEstado({ estado }: { estado: Estado }) {
  const base = "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold";
  switch (estado.tipo) {
    case "festejado":
      return <span className={`${base} bg-voy-50 text-voy`}>Festejado</span>;
    case "se-festeja":
      return <span className={`${base} bg-tinta-50 text-tinta`}>Ya hay festejo</span>;
    case "no-festejado":
      return <span className={`${base} bg-papel text-apagado`}>No se festejó</span>;
    case "falta":
      return (
        <span className={`${base} border border-linea text-apagado`}>
          {estado.dias === 0 ? "¡Hoy!" : estado.dias === 1 ? "Mañana" : Number.isFinite(estado.dias) ? `En ${estado.dias} días` : "Falta"}
        </span>
      );
  }
}

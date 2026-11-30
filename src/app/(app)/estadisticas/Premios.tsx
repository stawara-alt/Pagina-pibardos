import { Avatar } from "@/components/Avatar";
import { Palitos } from "@/components/Palitos";
import { Hoja } from "@/components/ui";
import type { Premio, StatsPersona } from "@/lib/calculos/estadisticas";
import { nombreCorto, type Usuario } from "@/lib/tipos";

// Premios cuyo valor es un conteo: se dibujan con palitos
const CONTEO: Record<string, (s: StatsPersona) => number> = {
  anfitrion: (s) => s.casas,
  "apaga-la-luz": (s) => s.vecesApagoLaLuz,
  "se-va-primero": (s) => s.vecesSeFueAntes,
  falta: (s) => s.faltazos,
};

export function Premios({
  premios,
  stats,
  usuarios,
}: {
  premios: Premio[];
  stats: Map<string, StatsPersona>;
  usuarios: Map<string, Usuario>;
}) {
  return (
    <ul className="space-y-3">
      {premios.map((p) => {
        const ganadores = p.podio.filter((x) => x.puesto === 1);
        const resto = p.podio.filter((x) => x.puesto > 1);
        const conteo = CONTEO[p.clave];
        return (
          <li key={p.clave}>
            <Hoja className="p-4">
              <h3 className="font-display text-2xl leading-tight font-extrabold">{p.titulo}</h3>
              <p className="text-sm text-apagado">{p.explicacion}</p>
              {ganadores.length === 0 ? (
                <p className="mt-3 text-apagado">Todavía nadie.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {ganadores.map((g) => {
                    const u = usuarios.get(g.userId);
                    const s = stats.get(g.userId);
                    return (
                      <li key={g.userId} className="flex items-center gap-3">
                        {u && <Avatar persona={u} tamanio="lg" />}
                        <div className="min-w-0">
                          <p className="truncate font-display text-3xl leading-none font-extrabold">{u ? nombreCorto(u) : "Alguien"}</p>
                          <p className="mt-1 flex items-center gap-2 font-semibold text-tinta">
                            {conteo && s && <Palitos n={conteo(s)} max={20} />}
                            {g.valor}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {resto.length > 0 && (
                <ol className="mt-3 space-y-1 border-t border-linea pt-3 text-sm">
                  {resto.map((x) => {
                    const u = usuarios.get(x.userId);
                    return (
                      <li key={x.userId} className="flex items-center gap-2">
                        <span className="w-5 font-display text-lg font-bold text-apagado">{x.puesto}</span>
                        {u && <Avatar persona={u} tamanio="sm" />}
                        <span className="flex-1 truncate font-semibold">{u ? nombreCorto(u) : "Alguien"}</span>
                        <span className="text-apagado">{x.valor}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Hoja>
          </li>
        );
      })}
    </ul>
  );
}

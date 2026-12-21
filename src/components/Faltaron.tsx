// Los invitados que no fueron (y si habían dicho que iban).

import { Avatar } from "./Avatar";
import { nombreCorto, type Usuario } from "@/lib/tipos";

export function Faltaron({ faltaron, rsvp }: { faltaron: Usuario[]; rsvp: Map<string, string | null> }) {
  if (faltaron.length === 0) return null;
  return (
    <div className="mt-3">
      <h3 className="mb-1.5 text-sm font-bold">Faltaron</h3>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {faltaron.map((u) => (
          <li key={u.id} className="flex items-center gap-1.5">
            <Avatar persona={u} tamanio="sm" />
            <span className="font-semibold">{nombreCorto(u)}</span>
            {rsvp.get(u.id) === "voy" && <span className="text-xs font-bold text-novoy">dijo que iba</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

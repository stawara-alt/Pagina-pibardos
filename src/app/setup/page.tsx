import { redirect } from "next/navigation";

// Antes existía para crear el primer admin. Ahora cada grupo se crea desde /crear.
export default function PaginaSetup() {
  redirect("/crear");
}

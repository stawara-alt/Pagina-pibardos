import Link from "next/link";
import { clasesBoton } from "@/components/ui";

export default function NoEncontrado() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <p className="font-display text-7xl font-extrabold text-tinta">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold">Esto no existe</h1>
      <p className="mt-2 text-apagado">El link está mal o el evento se borró.</p>
      <Link href="/" className={`${clasesBoton.primario} mt-6`}>
        Ir al inicio
      </Link>
    </main>
  );
}

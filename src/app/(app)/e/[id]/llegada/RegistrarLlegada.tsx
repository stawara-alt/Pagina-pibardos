"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { confirmarLlegadaEscaneada, type MensajeLlegada } from "@/app/acciones/asistencia";
import { clasesBoton } from "@/components/ui";

export function RegistrarLlegada({
  eventoId,
  titulo,
  vencido,
  mensajeFijo,
}: {
  eventoId: string;
  titulo: string;
  vencido: boolean;
  mensajeFijo?: MensajeLlegada;
}) {
  const [mensaje, setMensaje] = useState<MensajeLlegada | null>(
    mensajeFijo ??
      (vencido
        ? { tipo: "error", titulo: "Ese QR ya venció", detalle: "El QR cambia cada 30 segundos. Escanealo de nuevo desde el celular del anfitrión." }
        : null),
  );
  const enviado = useRef(false);

  useEffect(() => {
    if (vencido || mensajeFijo || enviado.current) return;
    enviado.current = true;
    confirmarLlegadaEscaneada(eventoId)
      .then(setMensaje)
      .catch(() => setMensaje({ tipo: "error", titulo: "No se pudo marcar", detalle: "Revisá la conexión y escaneá de nuevo." }));
  }, [eventoId, vencido, mensajeFijo]);

  const color = !mensaje ? "text-apagado" : mensaje.tipo === "ok" ? "text-voy" : mensaje.tipo === "aviso" ? "text-tinta" : "text-novoy";

  return (
    <div className="flex min-h-[70dvh] flex-col justify-center text-center">
      <p className="text-apagado">{titulo}</p>
      <h1 className={`mt-3 font-display text-5xl leading-[0.95] font-extrabold ${color}`} aria-live="polite">
        {mensaje ? mensaje.titulo : "Marcando tu llegada…"}
      </h1>
      {mensaje && <p className="mx-auto mt-3 max-w-xs text-lg">{mensaje.detalle}</p>}
      {mensajeFijo ? (
        <Link href="/perfil" className={`${clasesBoton.secundario} mx-auto mt-8 w-full max-w-xs`}>
          Ir a Vos
        </Link>
      ) : (
        <Link href={`/e/${eventoId}`} className={`${clasesBoton.secundario} mx-auto mt-8 w-full max-w-xs`}>
          Ver la juntada
        </Link>
      )}
    </div>
  );
}

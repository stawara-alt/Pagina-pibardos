"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect } from "react";
import { pedirEntrar, type EstadoPedido } from "@/app/acciones/sesion";
import { Mensaje, clasesBoton } from "@/components/ui";
import { linkWhatsApp } from "@/lib/whatsapp/mensajes";

/** Formulario de "pedir entrar". Los campos vienen del servidor (children). */
export function FormPedido({
  children,
  grupo,
  base,
  accion = pedirEntrar,
  volver = { href: "/login", texto: "Volver a la entrada" },
}: {
  children: React.ReactNode;
  grupo: string;
  base: string;
  accion?: (prev: EstadoPedido, fd: FormData) => Promise<EstadoPedido>;
  volver?: { href: string; texto: string };
}) {
  const [estado, enviar, pendiente] = useActionState<EstadoPedido, FormData>(accion, null);
  const listo = estado && "ok" in estado ? estado : null;

  // Que la pantalla de entrada de este celular lo muestre a él (con el pedido pendiente)
  useEffect(() => {
    if (!listo) return;
    try {
      localStorage.setItem("pib_ultimo_usuario", listo.id);
    } catch {}
  }, [listo]);

  if (listo) {
    const aviso = `¡Hola! Soy ${listo.nombre}: pedí entrar a ${grupo} en Juntadas. ¿Me aprobás? Se hace acá: ${base}/admin`;
    return (
      <div className="space-y-4">
        <p className="font-display text-4xl leading-[0.95] font-extrabold">¡Listo, {listo.nombre}!</p>
        <p>
          Tu pedido para entrar a <strong>{grupo}</strong> le llegó a los admins. Cuando te aprueben, entrás eligiendo tu nombre y
          poniendo el PIN que elegiste.
        </p>
        <a href={linkWhatsApp(aviso)} target="_blank" rel="noopener noreferrer" className={`${clasesBoton.whatsapp} w-full`}>
          Avisarle a un admin por WhatsApp
        </a>
        <Link href={volver.href} className={`${clasesBoton.secundario} w-full`}>
          {volver.texto}
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        startTransition(() => enviar(fd));
      }}
      className="space-y-5"
    >
      {children}
      {estado && "error" in estado && <Mensaje tipo="error">{estado.error}</Mensaje>}
      <button type="submit" disabled={pendiente} className={`${clasesBoton.primario} w-full`}>
        {pendiente ? "Enviando…" : "Pedir entrar"}
      </button>
    </form>
  );
}

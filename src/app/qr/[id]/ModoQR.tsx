"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState, useTransition } from "react";
import { abrirModoQR, llegueYo, type MensajeLlegada } from "@/app/acciones/asistencia";
import { Avatar, type PersonaAvatar } from "@/components/Avatar";
import { PanelPinche } from "@/components/PanelPinche";
import { nombreCorto } from "@/lib/tipos";

type EstadoQR = {
  url: string;
  msRestantes: number;
  estado: string;
  llegaron: { id: string; llegada: string; salida: string | null }[];
};

export function ModoQR({
  eventoId,
  titulo,
  horaCitada,
  soyAnfitrion,
  yoId,
  puedoPinchar,
  personas,
  cerrado,
  salida = false,
}: {
  eventoId: string;
  titulo: string;
  horaCitada: string;
  soyAnfitrion: boolean;
  yoId: string;
  puedoPinchar: boolean;
  personas: Record<string, PersonaAvatar & { id: string }>;
  cerrado: boolean;
  salida?: boolean;
}) {
  const router = useRouter();
  const [datos, setDatos] = useState<EstadoQR | null>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<MensajeLlegada | null>(null);
  const [pendiente, startTransition] = useTransition();

  // Al abrir: queda registrado quién muestra el QR y la juntada pasa a "en curso"
  useEffect(() => {
    if (cerrado) return;
    abrirModoQR(eventoId).then((r) => r.error && setError(r.error));
  }, [eventoId, cerrado]);

  // Pantalla siempre prendida mientras se muestra el QR
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const pedir = async () => {
      try {
        const wl = (
          navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }
        ).wakeLock;
        lock = (await wl?.request("screen")) ?? null;
      } catch {}
    };
    pedir();
    const alVolver = () => document.visibilityState === "visible" && pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      lock?.release().catch(() => {});
    };
  }, []);

  // Pide el token vigente y quién llegó; se repite cada pocos segundos
  useEffect(() => {
    if (cerrado) return;
    let vivo = true;
    let timer: ReturnType<typeof setTimeout>;
    const traer = async () => {
      try {
        const r = await fetch(`/api/eventos/${eventoId}/qr`, { cache: "no-store" });
        const j = await r.json();
        if (!vivo) return;
        if (!r.ok) {
          setError(j.error ?? "No se pudo cargar el QR.");
        } else {
          setError(null);
          setDatos(j);
          if (j.estado === "pinchado") return;
          timer = setTimeout(traer, Math.min(4000, j.msRestantes + 300));
          return;
        }
      } catch {
        if (vivo) setError("Sin conexión. Reintentando…");
      }
      timer = setTimeout(traer, 4000);
    };
    traer();
    return () => {
      vivo = false;
      clearTimeout(timer);
    };
  }, [eventoId, cerrado]);

  useEffect(() => {
    if (!datos?.url) return;
    QRCode.toString(datos.url, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then(setSvg)
      .catch(() => setError("No se pudo dibujar el QR."));
  }, [datos?.url]);

  const llegaron = (datos?.llegaron ?? []).filter((l) => personas[l.id]);
  const yaLlegue = soyAnfitrion || llegaron.some((l) => l.id === yoId);

  if (cerrado || datos?.estado === "pinchado") {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-5xl font-extrabold">{salida ? "Terminó 🪩" : "Pinchó 🌙"}</p>
        <p className="mt-2 text-apagado">{titulo} ya está cerrada.</p>
        <Link href={`/e/${eventoId}`} className="mt-6 font-bold text-tinta">
          Ver cómo fue
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-texto">
      <div className="flex items-center justify-between">
        <Link href={`/e/${eventoId}`} className="inline-flex min-h-10 items-center text-sm font-semibold text-tinta">
          Salir del modo QR
        </Link>
        <span className="text-sm text-apagado">Citada {horaCitada}</span>
      </div>

      <h1 className="mt-2 text-center font-display text-3xl leading-tight font-extrabold">{titulo}</h1>
      <p className="text-center text-apagado">Escaneá con la cámara para marcar tu llegada</p>

      <div className="mx-auto mt-4 aspect-square w-full max-w-[min(86vw,56dvh)]">
        {svg ? (
          <div
            className="size-full [&>svg]:size-full"
            role="img"
            aria-label="Código QR para marcar la llegada"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="size-full animate-pulse rounded-xl bg-papel" />
        )}
      </div>
      {datos && (
        <div className="mx-auto mt-2 h-1.5 w-full max-w-[min(86vw,56dvh)] overflow-hidden rounded-full bg-papel" aria-hidden>
          <div
            key={datos.url}
            className="h-full rounded-full bg-tinta"
            style={{
              animation: `pib-cuenta ${datos.msRestantes}ms linear forwards`,
              ["--pib-desde" as string]: `${(datos.msRestantes / 30000) * 100}%`,
            }}
          />
        </div>
      )}
      <p className="mt-1 text-center text-xs text-apagado">El código cambia cada 30 segundos: una foto no sirve.</p>
      {error && <p className="mt-2 text-center text-sm font-semibold text-novoy">{error}</p>}

      <section className="mt-5">
        <p className="mb-2 text-sm font-bold">
          Llegaron {llegaron.length}
          {soyAnfitrion ? " (más vos)" : ""}
        </p>
        <ul className="flex flex-wrap gap-2">
          {llegaron.map((l) => (
            <li key={l.id} className="flex items-center gap-1.5 rounded-full bg-papel py-1 pr-3 pl-1 text-sm font-semibold">
              <Avatar persona={personas[l.id]} tamanio="sm" />
              {nombreCorto(personas[l.id])}
            </li>
          ))}
        </ul>
      </section>

      {mensaje && (
        <p
          className={`mt-4 rounded-xl px-4 py-3 text-center font-bold ${mensaje.tipo === "error" ? "bg-novoy-50 text-novoy" : "bg-voy-50 text-voy"}`}
        >
          {mensaje.titulo}
        </p>
      )}

      <div className="mt-auto space-y-2 pt-6">
        {!yaLlegue && (
          <button
            type="button"
            disabled={pendiente}
            onClick={() => startTransition(async () => setMensaje(await llegueYo(eventoId)))}
            className="min-h-12 w-full rounded-xl border-2 border-tinta font-bold text-tinta disabled:opacity-50"
          >
            Llegué
          </button>
        )}
        {puedoPinchar && <PanelPinche eventoId={eventoId} salida={salida} onListo={() => router.push(`/e/${eventoId}`)} />}
      </div>
    </div>
  );
}

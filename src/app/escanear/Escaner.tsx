"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rutaDeQR } from "@/lib/qr-escaneo";

type Estado = "pidiendo" | "escaneando" | "sin-permiso" | "sin-camara" | "leido";

type Detector = { detect: (fuente: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };
  }
}

/** Lector de QR con la cámara del celular, adentro de la app. */
export function Escaner({ titulo, volver }: { titulo: string | null; volver: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<Estado>("pidiendo");
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cuadro = 0;
    let terminado = false;
    let ultimoAviso = 0;
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });

    async function leerConDetector(): Promise<((v: HTMLVideoElement) => Promise<string | null>) | null> {
      try {
        if (!window.BarcodeDetector) return null;
        const formatos = (await window.BarcodeDetector.getSupportedFormats?.()) ?? ["qr_code"];
        if (!formatos.includes("qr_code")) return null;
        const d = new window.BarcodeDetector({ formats: ["qr_code"] });
        return async (v) => (await d.detect(v))[0]?.rawValue ?? null;
      } catch {
        return null;
      }
    }

    async function arrancar() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setEstado("sin-camara");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch (e) {
        const nombre = (e as DOMException)?.name;
        setEstado(nombre === "NotAllowedError" || nombre === "SecurityError" ? "sin-permiso" : "sin-camara");
        return;
      }
      if (terminado || !video.current) return stream.getTracks().forEach((t) => t.stop());
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      setEstado("escaneando");

      // En Android (Chrome) lee el propio navegador; en iPhone, jsQR
      const conDetector = await leerConDetector();
      const jsQR = conDetector ? null : (await import("jsqr")).default;
      let ocupado = false;
      let ultimo = 0;

      const paso = async (t: number) => {
        if (terminado) return;
        cuadro = requestAnimationFrame(paso);
        const v = video.current;
        if (ocupado || !v || v.readyState < 2 || t - ultimo < 120) return;
        ultimo = t;
        ocupado = true;
        try {
          let texto: string | null = null;
          if (conDetector) {
            texto = await conDetector(v);
          } else if (jsQR && ctx) {
            const escala = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
            lienzo.width = Math.round(v.videoWidth * escala);
            lienzo.height = Math.round(v.videoHeight * escala);
            ctx.drawImage(v, 0, 0, lienzo.width, lienzo.height);
            const img = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
            texto = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
          }
          if (texto) {
            const ruta = rutaDeQR(texto);
            if (ruta) {
              terminado = true;
              cancelAnimationFrame(cuadro);
              navigator.vibrate?.(60);
              setEstado("leido");
              stream?.getTracks().forEach((tr) => tr.stop());
              window.location.assign(ruta);
              return;
            }
            if (t - ultimoAviso > 2500) {
              ultimoAviso = t;
              setAviso("Ese QR no es de una juntada. Apuntá al QR del celular del anfitrión.");
            }
          }
        } catch {
          // Un cuadro que no se pudo leer: se sigue con el próximo
        } finally {
          ocupado = false;
        }
      };
      cuadro = requestAnimationFrame(paso);
    }

    arrancar();
    return () => {
      terminado = true;
      cancelAnimationFrame(cuadro);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  return (
    <div className="flex h-full flex-col">
      <video ref={video} playsInline muted autoPlay className="absolute inset-0 size-full object-cover" aria-hidden />

      {/* Oscurece todo menos el cuadrado del centro */}
      {estado === "escaneando" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
          <div className="aspect-square w-[70vmin] max-w-80 rounded-3xl shadow-[0_0_0_100vmax_rgba(0,0,0,0.55)] ring-4 ring-white/90" />
        </div>
      )}

      <header className="relative flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <Link href={volver} className="flex min-h-11 items-center rounded-full bg-black/50 px-4 font-semibold backdrop-blur">
          Cancelar
        </Link>
      </header>

      <div className="relative mt-auto px-5 pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
        {estado === "pidiendo" && <p className="text-lg font-semibold">Abriendo la cámara…</p>}
        {estado === "escaneando" && (
          <>
            <h1 className="font-display text-4xl font-extrabold">Escaneá el QR</h1>
            <p className="mt-1 text-white/85">
              {titulo ? `${titulo}: apuntá` : "Apuntá"} al QR del celular del anfitrión.
            </p>
          </>
        )}
        {estado === "leido" && (
          <h1 className="font-display text-4xl font-extrabold" aria-live="polite">
            ¡Leído! Anotando tu llegada…
          </h1>
        )}
        {estado === "sin-permiso" && (
          <div className="rounded-2xl bg-white p-5 text-left text-texto">
            <h1 className="font-display text-3xl font-extrabold">Falta permiso para la cámara</h1>
            <p className="mt-2 text-sm">
              Habilitala para esta página: en iPhone, <strong>Ajustes → Safari → Cámara → Permitir</strong>; en Android, tocá el
              candado de la barra de direcciones → <strong>Permisos → Cámara</strong>. Después volvé a intentar.
            </p>
            <p className="mt-2 text-sm text-apagado">También podés escanearlo con la cámara del celular, fuera de la app.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-4 min-h-12 w-full rounded-xl bg-tinta font-bold text-white">
              Probar de nuevo
            </button>
          </div>
        )}
        {estado === "sin-camara" && (
          <div className="rounded-2xl bg-white p-5 text-left text-texto">
            <h1 className="font-display text-3xl font-extrabold">No encontré la cámara</h1>
            <p className="mt-2 text-sm">Escanealo con la app de cámara del celular: abre la juntada y anota tu llegada igual.</p>
          </div>
        )}
        {aviso && (
          <p role="status" className="mt-3 rounded-xl bg-white/90 px-4 py-2 text-sm font-semibold text-texto">
            {aviso}
          </p>
        )}
      </div>
    </div>
  );
}

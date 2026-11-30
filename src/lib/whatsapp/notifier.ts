// Interfaz para mandar avisos. Hoy se usa WaLinkNotifier, que arma links de
// wa.me para que la persona los toque y los mande ella misma.
//
// CloudApiNotifier queda preparado para el envío 100% automático (WhatsApp
// Cloud API de Meta o Twilio). NO está implementado: necesita una cuenta de
// Meta Business verificada, un número dedicado y plantillas de mensaje aprobadas.

import { linkWhatsApp } from "./mensajes";

export type Destino = { tipo: "grupo" } | { tipo: "persona"; nombre: string; telefono: string | null };

export type ResultadoEnvio =
  | { modo: "link"; url: string } // hay que tocar el link para mandarlo
  | { modo: "sin_telefono" } // esa persona no tiene teléfono cargado
  | { modo: "enviado"; idExterno: string }; // envío automático

export interface Notifier {
  /** true si manda solo; false si devuelve links para tocar. */
  readonly automatico: boolean;
  enviar(destino: Destino, texto: string): Promise<ResultadoEnvio>;
}

export class WaLinkNotifier implements Notifier {
  readonly automatico = false;

  async enviar(destino: Destino, texto: string): Promise<ResultadoEnvio> {
    if (destino.tipo === "grupo") return { modo: "link", url: linkWhatsApp(texto) };
    if (!destino.telefono) return { modo: "sin_telefono" };
    return { modo: "link", url: linkWhatsApp(texto, destino.telefono) };
  }
}

export class CloudApiNotifier implements Notifier {
  readonly automatico = true;

  async enviar(): Promise<ResultadoEnvio> {
    // Pasos para implementarlo más adelante:
    // 1. Crear una app en developers.facebook.com y una cuenta de WhatsApp Business.
    // 2. Aprobar una plantilla (los mensajes iniciados por el negocio la necesitan).
    // 3. POST https://graph.facebook.com/vXX.X/{phone-number-id}/messages con el token.
    // A un grupo de WhatsApp no se puede mandar por la API: solo a personas.
    throw new Error("El envío automático por WhatsApp todavía no está implementado.");
  }
}

export function obtenerNotifier(): Notifier {
  return process.env.WHATSAPP_MODO === "cloud_api" ? new CloudApiNotifier() : new WaLinkNotifier();
}

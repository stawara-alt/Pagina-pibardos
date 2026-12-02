// Estado de "instalar la app" (solo en el navegador).
// Chrome en Android avisa con el evento beforeinstallprompt que se puede instalar; lo atrapa
// un script chiquito en <head> (SCRIPT_INSTALACION) apenas carga la página, antes que React.

export type EventoInstalar = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __eventoInstalar?: EventoInstalar | null;
    __appInstalada?: boolean;
  }
}

/** Se mete en <head>: guarda el evento para usarlo cuando la persona toque "Instalar". */
export const SCRIPT_INSTALACION = `
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.__eventoInstalar = e;
  window.dispatchEvent(new Event("juntadas-instalacion"));
});
window.addEventListener("appinstalled", function () {
  window.__eventoInstalar = null;
  window.__appInstalada = true;
  window.dispatchEvent(new Event("juntadas-instalacion"));
});
`;

/**
 * instalada: ya se abre como app (no hay que mostrar nada)
 * lista:     Chrome/Android/compu: se instala con un botón
 * iphone:    Safari no tiene botón: hay que explicar "Compartir → Agregar a inicio"
 * manual:    otro navegador: explicar cómo hacerlo desde el menú
 */
export type EstadoInstalacion = "instalada" | "lista" | "iphone" | "manual";

export function estadoInstalacion(): EstadoInstalacion {
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone || window.__appInstalada) return "instalada";
  if (window.__eventoInstalar) return "lista";
  const ua = navigator.userAgent;
  const esIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return esIOS ? "iphone" : "manual";
}

export function suscribirInstalacion(avisar: () => void): () => void {
  window.addEventListener("juntadas-instalacion", avisar);
  const mq = window.matchMedia?.("(display-mode: standalone)");
  mq?.addEventListener?.("change", avisar);
  return () => {
    window.removeEventListener("juntadas-instalacion", avisar);
    mq?.removeEventListener?.("change", avisar);
  };
}

/** Abre el cartel de instalación de Chrome. Devuelve true si la persona aceptó. */
export async function instalar(): Promise<boolean> {
  const e = window.__eventoInstalar;
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  window.__eventoInstalar = null;
  window.dispatchEvent(new Event("juntadas-instalacion"));
  return outcome === "accepted";
}

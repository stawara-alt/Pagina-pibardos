import type { MetadataRoute } from "next";

// Lo que hace que se pueda instalar como app: nombre, ícono y que abra sin la barra del navegador.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Juntadas",
    short_name: "Juntadas",
    description: "Las juntadas de tu grupo de amigos: quién pone casa, quién viene, a qué hora pincha y quién le debe a quién.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef1f6",
    theme_color: "#eef1f6",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Armar una juntada", url: "/e/nuevo", icons: [{ src: "/iconos/icono-192.png", sizes: "192x192" }] },
      { name: "Cargar un gasto", url: "/cuentas/nuevo", icons: [{ src: "/iconos/icono-192.png", sizes: "192x192" }] },
      { name: "Cuentas", url: "/cuentas", icons: [{ src: "/iconos/icono-192.png", sizes: "192x192" }] },
    ],
  };
}

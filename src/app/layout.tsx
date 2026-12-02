import type { Metadata, Viewport } from "next";
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "./globals.css";
import { RegistrarServiceWorker } from "@/components/InstalarApp";
import { SCRIPT_INSTALACION } from "@/lib/instalacion";

export const metadata: Metadata = {
  title: { default: "Juntadas", template: "%s | Juntadas" },
  description: "Las juntadas de tu grupo de amigos: quién pone casa, quién viene y a qué hora pincha.",
  applicationName: "Juntadas",
  appleWebApp: { capable: true, title: "Juntadas", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#eef1f6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <head>
        {/* Atrapa el aviso de "se puede instalar" de Chrome antes de que cargue React */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_INSTALACION }} />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const ITEMS = [
  {
    href: "/",
    etiqueta: "Inicio",
    activo: (p: string) => p === "/",
    icono: <path d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />,
  },
  {
    href: "/eventos",
    etiqueta: "Eventos",
    activo: (p: string) => p.startsWith("/eventos") || p.startsWith("/e/"),
    icono: (
      <>
        <rect x="4" y="5.5" width="16" height="15" rx="2" />
        <path d="M4 10h16M9 3.5v4M15 3.5v4" />
      </>
    ),
  },
  {
    href: "/estadisticas",
    etiqueta: "Números",
    activo: (p: string) => p.startsWith("/estadisticas") || p.startsWith("/resumen"),
    icono: <path d="M6 20V13M12 20V6M18 20v-9M3.5 20.5h17" />,
  },
  {
    href: "/cuentas",
    etiqueta: "Cuentas",
    activo: (p: string) => p.startsWith("/cuentas"),
    icono: (
      <>
        <rect x="3" y="6.5" width="18" height="11" rx="2" />
        <circle cx="12" cy="12" r="2.6" />
        <path d="M6.5 9.5v.01M17.5 14.5v.01" />
      </>
    ),
  },
  {
    href: "/perfil",
    etiqueta: "Vos",
    activo: (p: string) => p.startsWith("/perfil") || p.startsWith("/admin"),
    icono: (
      <>
        <circle cx="12" cy="8.5" r="3.75" />
        <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
      </>
    ),
  },
];

/** La barra se dibuja primero sin sección marcada y se completa con la ruta actual. */
export function BarraInferior() {
  return (
    <Suspense fallback={<Barra pathname="" />}>
      <BarraConRuta />
    </Suspense>
  );
}

function BarraConRuta() {
  return <Barra pathname={usePathname()} />;
}

function Barra({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-hoja/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {ITEMS.map((item) => {
          const activo = item.activo(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={activo ? "page" : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  activo ? "text-tinta" : "text-apagado"
                }`}
              >
                {activo && <span className="absolute inset-x-4 top-0 h-[3px] rounded-b bg-tinta" />}
                <svg
                  viewBox="0 0 24 24"
                  className="size-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={activo ? 2.2 : 1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  {item.icono}
                </svg>
                {item.etiqueta}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

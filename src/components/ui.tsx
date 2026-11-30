import Link from "next/link";

export const clasesBoton = {
  primario:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-tinta px-5 font-bold text-white hover:bg-tinta-oscura disabled:opacity-50",
  secundario:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-linea bg-hoja px-5 font-bold text-texto hover:border-tinta disabled:opacity-50",
  peligro:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-novoy/40 bg-hoja px-5 font-bold text-novoy hover:bg-novoy-50 disabled:opacity-50",
  whatsapp:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1f8f4e] px-5 font-bold text-white hover:bg-[#187a42]",
};

export function Titulo({ children, volver }: { children: React.ReactNode; volver?: { href: string; texto: string } }) {
  return (
    <header className="mb-5">
      {volver && (
        <Link href={volver.href} className="mb-2 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-tinta">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
            <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {volver.texto}
        </Link>
      )}
      <h1 className="font-display text-[2.6rem] leading-[0.95] font-extrabold tracking-[-0.01em] text-texto">
        {children}
      </h1>
    </header>
  );
}

export function Subtitulo({ children, extra }: { children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="mt-8 mb-3 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-2xl leading-none font-bold">{children}</h2>
      {extra}
    </div>
  );
}

export function Hoja({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-linea bg-hoja ${className}`}>{children}</div>;
}

export function Mensaje({ tipo, children }: { tipo: "error" | "ok" | "info"; children: React.ReactNode }) {
  const estilos = {
    error: "border-novoy/30 bg-novoy-50 text-novoy",
    ok: "border-voy/30 bg-voy-50 text-voy",
    info: "border-linea bg-tinta-50 text-tinta-oscura",
  }[tipo];
  return (
    <p role={tipo === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${estilos}`}>
      {children}
    </p>
  );
}

export function Cargando({ lineas = 3 }: { lineas?: number }) {
  return (
    <div aria-busy="true" aria-label="Cargando" className="animate-pulse space-y-3">
      <div className="h-10 w-2/3 rounded-lg bg-linea/70" />
      {Array.from({ length: lineas }, (_, i) => (
        <div key={i} className="h-20 rounded-2xl bg-linea/50" />
      ))}
    </div>
  );
}

export function Etiqueta({ htmlFor, children, ayuda }: { htmlFor: string; children: React.ReactNode; ayuda?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-bold">
      {children}
      {ayuda && <span className="mt-0.5 block text-xs font-normal text-apagado">{ayuda}</span>}
    </label>
  );
}

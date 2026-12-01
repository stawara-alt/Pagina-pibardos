import { BarraInferior } from "@/components/BarraInferior";
import { BarraSuperior } from "@/components/BarraSuperior";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto min-h-dvh max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-28">
        <BarraSuperior />
        {children}
      </main>
      <BarraInferior />
    </>
  );
}

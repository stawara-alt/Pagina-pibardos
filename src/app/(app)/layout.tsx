import { BarraInferior } from "@/components/BarraInferior";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto min-h-dvh max-w-md px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28">
        {children}
      </main>
      <BarraInferior />
    </>
  );
}

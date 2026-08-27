"use client";

import { useEffect } from "react";
import { CircleX, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  /** Next 16.2+: reintenta re-renderizando el árbol. Sustituye a reset(). */
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    // El `sm:min-h-full sm:justify-center` es todo lo que cambia, y cambia
    // SOLO de 640px para arriba: por debajo el móvil queda intacto.
    //
    // Esta pantalla se pinta dentro del área de scroll del shell, que es un
    // flex item con `flex: 1` y por tanto tiene altura definida — de ahí que un
    // `min-height: 100%` se resuelva contra ella. Sin eso, un aviso de tres
    // líneas con `py-16` se quedaba pegado al borde de arriba con 600px de
    // vacío debajo en un monitor, que es la postura de «la página ha terminado
    // de cargar y esto es lo que hay» y no la de un error. Con la altura
    // completa y el centrado vertical, ocupa la pantalla y se lee como lo que
    // es: esto no ha ido bien, vuelve a intentarlo.
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-6 py-16 text-center sm:min-h-full sm:justify-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-[color:var(--color-danger)]/10 text-[color:var(--color-danger)]">
        <CircleX className="size-7" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold">Algo ha fallado</h1>
      <p className="text-sm text-[color:var(--color-fg-muted)]">
        {error.message || "No hemos podido cargar esta pantalla."}
      </p>
      <Button variant="brand" onClick={() => unstable_retry()}>
        <RotateCcw className="size-4" aria-hidden />
        Reintentar
      </Button>
    </div>
  );
}

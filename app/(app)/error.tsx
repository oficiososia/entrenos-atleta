"use client";

import { useEffect } from "react";
import { CircleX, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-[color:var(--color-danger)]/10 text-[color:var(--color-danger)]">
        <CircleX className="size-7" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold">Algo ha fallado</h1>
      <p className="text-sm text-[color:var(--color-fg-muted)]">
        {error.message || "No hemos podido cargar esta pantalla."}
      </p>
      <Button variant="brand" onClick={reset}>
        <RotateCcw className="size-4" aria-hidden />
        Reintentar
      </Button>
    </div>
  );
}

"use client";

import { BookOpen, ChevronRight } from "lucide-react";

import { abrirTutorial } from "./tutorial-estado";

/**
 * «Ver el tutorial» — la fila de Ajustes que vuelve a abrir el recorrido
 * (`tutorial.tsx`, montado en el shell). Es también el último paso del
 * recorrido (`data-tour="ajustes-tutorial"`). Mismas medidas que `FilaDeAjustes`
 * de `app/(app)/ajustes/page.tsx`, pero es un botón: no navega, abre.
 */
export function VerTutorial() {
  return (
    <button
      type="button"
      onClick={abrirTutorial}
      aria-haspopup="dialog"
      data-tour="ajustes-tutorial"
      className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left pulsable pulsable-fila hover:bg-[color:var(--color-surface-2)]"
    >
      <span className="shrink-0 text-[color:var(--color-fg-subtle)]">
        <BookOpen className="size-[18px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[length:var(--fs-4)] font-medium text-[color:var(--color-fg)]">Ver el tutorial</span>
        <span className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">Un recorrido por todas las pantallas</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-[color:var(--color-fg-subtle)]" aria-hidden />
    </button>
  );
}

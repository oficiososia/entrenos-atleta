"use client";

import { CLASE_FILA, ContenidoDeFila } from "@/components/cuenta/lista-de-ajustes";
import { cn } from "@/lib/utils";

import { abrirTutorial } from "./tutorial-estado";

/**
 * «Ver el tutorial» — la fila de Ajustes que vuelve a abrir el recorrido
 * (`tutorial.tsx`, montado en el shell). Es también el último paso del
 * recorrido (`data-tour="ajustes-tutorial"`). Mismas medidas que `FilaDeAjustes`
 * de `app/(app)/ajustes/(inicio)/page.tsx`, pero es un botón: no navega, abre.
 */
export function VerTutorial() {
  return (
    <button
      type="button"
      onClick={abrirTutorial}
      aria-haspopup="dialog"
      data-tour="ajustes-tutorial"
      className={cn(CLASE_FILA, "cursor-pointer")}
    >
      <ContenidoDeFila titulo="Ver el tutorial" />
    </button>
  );
}

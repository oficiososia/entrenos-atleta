"use client";

import { BookOpen, ChevronRight } from "lucide-react";

import { CLASE_FILA, piezasDeFila as f } from "@/components/cuenta/lista-de-ajustes";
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
      <BookOpen className={cn(f.icono, "size-5")} aria-hidden />
      <span className={f.texto}>
        <span className={f.titulo}>Ver el tutorial</span>
        <span className={f.detalle}>Un recorrido por todas las pantallas</span>
      </span>
      <ChevronRight className={cn(f.chevron, "size-4")} aria-hidden />
    </button>
  );
}

"use client";

/**
 * `useBloquearScroll(activo)` — mientras `activo`, la página de detrás de una
 * capa modal no se desplaza ni rebota. UNO para la app: lo usan `<Sheet>`
 * (`components/ui/sheet.tsx`), `<AlertDialog>` (`components/ui/alert-dialog.tsx`)
 * y `<PairModal>` (`components/actividades/pair-modal.tsx`). La técnica (iOS,
 * barra de scroll, pila de capas) vive en `lib/ui/bloquear-scroll.ts`.
 */
import { useEffect } from "react";

import { bloquearScroll } from "@/lib/ui/bloquear-scroll";

export function useBloquearScroll(activo: boolean): void {
  useEffect(() => {
    if (!activo) return;
    return bloquearScroll();
  }, [activo]);
}

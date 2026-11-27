"use client";

import { Button } from "@/components/ui/button";

/** «Guardar en PDF»: abre el diálogo de impresión del navegador (A4, sin dependencias). */
export function BotonImprimir() {
  return (
    <Button type="button" variant="oro" size="sm" onClick={() => window.print()}>
      Guardar en PDF
    </Button>
  );
}

"use client";

import { Button } from "@/components/ui/button";

import { AbreloFuera, useNavegadorDeApp } from "./recordatorios-del-plan";

/**
 * «Guardar en PDF»: abre el diálogo de impresión del navegador (A4, sin dependencias).
 * Dentro del navegador de una app (Instagram, Facebook, TikTok…) `window.print()`
 * no suele hacer nada: en su lugar, «Para guardarlo en PDF, ábrelo en Safari/Chrome»
 * con su botón (`AbreloFuera`). Sin `enlace`, el de esta página.
 */
export function BotonImprimir({ enlace }: { enlace?: string }) {
  const dentroDeApp = useNavegadorDeApp();
  if (dentroDeApp) return <AbreloFuera enlace={enlace} motivo="pdf" />;
  return (
    <Button type="button" variant="oro" size="sm" onClick={() => window.print()}>
      Guardar en PDF
    </Button>
  );
}

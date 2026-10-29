"use client";

/**
 * «Enviar al reloj» — la acción DISCRETA que manda a intervals.icu (y de ahí
 * al reloj) los entrenos de un día o de un rango. Va DENTRO de la tarjeta del
 * entreno (petición del dueño, 29-oct: antes era un botón suelto «Mandar a mi
 * reloj» arriba del día): terciario del handoff, icono de reloj y texto, y el
 * resultado en una línea a su lado —«✓ Enviado a tu reloj», o el aviso que
 * toque con su enlace—, sin cajas.
 *
 * Solo a mano: nunca se manda solo (decisión del entrenador, 24-oct). El envío
 * es el de siempre: `useMandarAMiReloj` (`boton-mandar-a-mi-reloj.tsx`) →
 * server action `lib/intervals-icu/mandar-a-mi-reloj-actions.ts` →
 * `POST /api/atleta/publicar` de la app del entrenador, con los textos de
 * `lib/intervals-icu/mandar-a-mi-reloj.ts`.
 *
 * OJO: esa API manda por FECHAS (`desde`–`hasta`), no por sesión. Desde la
 * tarjeta de un entreno se manda SU DÍA: si ese día hay dos entrenos, van los
 * dos (y lo que ya estaba se contesta «Ya estaba en tu reloj», no se duplica).
 *
 * Lo pintan la tarjeta del día (`components/assignment-card.tsx`) y la vista
 * Semana del calendario (la semana entera, `components/calendario/vista-semana.tsx`).
 * Quien lo pone decide si toca: lo pasado no se manda al reloj.
 */

import { Loader2, Watch } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { AvisoDeMandar, useMandarAMiReloj } from "./boton-mandar-a-mi-reloj";

export interface EnviarAlRelojProps {
  /** `YYYY-MM-DD`: el día que se manda (o el primero del rango). */
  desde: string;
  /** `YYYY-MM-DD`, incluido; por defecto, `desde` (un día). Como mucho 14 días. */
  hasta?: string;
  /** El texto del botón; por defecto «Enviar al reloj». */
  texto?: string;
  /** Nombre accesible, si el texto no basta (p. ej. «Enviar Natación técnica al reloj»). */
  ariaLabel?: string;
  className?: string;
}

export function EnviarAlReloj({ desde, hasta = desde, texto = "Enviar al reloj", ariaLabel, className }: EnviarAlRelojProps) {
  const { pendiente, aviso, mandar } = useMandarAMiReloj();

  return (
    <div className={cn("flex flex-wrap items-center gap-x-2", className)}>
      <Button
        type="button"
        variant="tertiary"
        size="sm"
        onClick={() => mandar(desde, hasta)}
        disabled={pendiente}
        aria-label={ariaLabel}
        className="gap-1.5"
      >
        {pendiente ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Watch className="size-4" aria-hidden />
        )}
        {pendiente ? "Enviando…" : texto}
      </Button>
      {/* La región viva existe siempre: así el lector de pantalla anuncia el resultado. */}
      <AvisoDeMandar aviso={aviso} marca className="m-0 min-w-0 text-[length:var(--fs-3)]" />
    </div>
  );
}

"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetAcciones, SheetTitulo } from "@/components/ui/sheet";
import { GLOSARIO, type ClaveDeTermino } from "@/lib/ayuda/glosario";
import { cn } from "@/lib/utils";

/**
 * El «?» del glosario (`lib/ayuda/glosario.ts`): un botón de 44 px junto a una
 * sigla que abre una hoja (la `Sheet` de la app: dialog modal, Escape, foco que
 * vuelve) con la definición en llano y, debajo, de dónde sale. Se usa en
 * Analítica, en Actividades (la carga) y donde haga falta explicar una sigla.
 */
export function AyudaDeTermino({ termino, className }: { termino: ClaveDeTermino; className?: string }) {
  const [abierta, setAbierta] = useState(false);
  const t = GLOSARIO[termino];
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-haspopup="dialog"
        aria-label={`¿Qué es ${t.nombre}?`}
        // 44 × 44 de zona táctil; el círculo visible es de 20 px.
        className={cn("pulsable -my-3 inline-flex size-11 shrink-0 items-center justify-center", className)}
      >
        <span
          aria-hidden
          className="flex size-5 items-center justify-center rounded-full border border-[color:var(--color-border)] text-[length:var(--fs-2)] font-bold text-[color:var(--color-fg-muted)]"
        >
          ?
        </span>
      </button>
      <Sheet open={abierta} onClose={() => setAbierta(false)} label={`¿Qué es ${t.nombre}?`}>
        {/* El ritmo de las demás hojas (QA A-14): título, cuerpo a 16, la
            fuente apartada por un filete, y el cierre estándar (el
            secundario `grande`) para no depender del gesto ni de Escape. */}
        <SheetTitulo>{t.nombre}</SheetTitulo>
        <p className="text-[length:var(--fs-5)] leading-relaxed text-[color:var(--color-fg)]">{t.definicion}</p>
        <p className="mt-4 border-t border-[color:var(--color-border-subtle)] pt-3 text-[length:var(--fs-3)] leading-snug text-[color:var(--color-fg-muted)]">
          {t.fuente}
        </p>
        <SheetAcciones>
          <Button variant="outline" size="grande" onClick={() => setAbierta(false)}>
            Entendido
          </Button>
        </SheetAcciones>
      </Sheet>
    </>
  );
}

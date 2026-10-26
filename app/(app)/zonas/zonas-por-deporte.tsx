"use client";

import { useState, type ReactNode } from "react";

import { Deck } from "@/components/layout/layouts";
import { cn } from "@/lib/utils";

/**
 * Las tablas de zonas, una por deporte. En móvil y tablet, UNA a la vista con
 * un selector arriba (Natación · Ciclismo · Carrera): apiladas eran más de
 * 1.200 px de scroll para ver a cuánto va tu Z4. Desde 1024 px, las tres en
 * fila (`<Deck>`), para comparar de un vistazo, y el selector desaparece.
 *
 * Las tablas las pinta el servidor (`zones-table.tsx`) y llegan como
 * `contenido`; aquí solo se elige cuál se ve. Lo usa `ZonesTables`.
 */
export interface DeporteConZonas {
  id: string;
  nombre: string;
  contenido: ReactNode;
}

export function ZonasPorDeporte({
  deportes,
  inicial,
}: {
  deportes: DeporteConZonas[];
  /** El que se ve primero en móvil. */
  inicial: string;
}) {
  const [activo, setActivo] = useState(inicial);

  return (
    <div className="flex flex-col gap-3">
      {deportes.length > 1 && (
        <div
          role="tablist"
          aria-label="Deporte"
          className="grid gap-1 rounded-full bg-[color:var(--color-surface-2)] p-1 lg:hidden"
          style={{ gridTemplateColumns: `repeat(${deportes.length}, minmax(0, 1fr))` }}
        >
          {deportes.map((d) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              id={`zonas-tab-${d.id}`}
              aria-selected={activo === d.id}
              aria-controls={`zonas-panel-${d.id}`}
              onClick={() => setActivo(d.id)}
              className={cn(
                "min-h-10 rounded-full px-2 text-[length:var(--fs-3)] font-medium transition-colors duration-150",
                activo === d.id
                  ? "bg-[color:var(--color-surface)] text-[color:var(--color-fg)] outline outline-1 outline-[color:var(--color-border)]"
                  : "text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
              )}
            >
              {d.nombre}
            </button>
          ))}
        </div>
      )}

      <Deck>
        {deportes.map((d) => (
          <div
            key={d.id}
            id={`zonas-panel-${d.id}`}
            role="tabpanel"
            aria-labelledby={deportes.length > 1 ? `zonas-tab-${d.id}` : undefined}
            // `self-start`: cada tarjeta mide lo suyo y no se estira a la más
            // alta de su fila (Ciclismo lleva los W/kg y es la más alta).
            className={cn("self-start", activo !== d.id && "max-lg:hidden")}
          >
            {d.contenido}
          </div>
        ))}
      </Deck>
    </div>
  );
}

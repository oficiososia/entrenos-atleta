"use client";

import { useState, type ReactNode } from "react";

import { Deck } from "@/components/layout/layouts";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { cn } from "@/lib/utils";
import k from "@/components/cuenta/ajustes.module.css";
import { EntradaDeTrazos } from "@/components/forma/entrada-de-trazos";

import z from "./zonas.module.css";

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
    <div>
      {deportes.length > 1 && (
        <SelectorSegmentado
          etiqueta="Deporte"
          idPanel="zonas"
          className={cn(z.selector, "lg:hidden")}
          opciones={deportes.map((d) => ({ id: d.id, etiqueta: d.nombre }))}
          valor={activo}
          onCambio={setActivo}
        />
      )}

      <Deck>
        {deportes.map((d) => (
          <EntradaDeTrazos
            como="div"
            key={d.id}
            // Dibujado por defecto; el fundido solo al cambiar de deporte, y
            // solo si va a correr (`.panel` del kit).
            activa={activo === d.id}
            id={`zonas-${d.id}`}
            role="tabpanel"
            aria-labelledby={deportes.length > 1 ? `zonas-tab-${d.id}` : undefined}
            // `self-start`: cada tarjeta mide lo suyo y no se estira a la más
            // alta de su fila (Ciclismo lleva los W/kg y es la más alta).
            className={cn("self-start", k.panel, activo !== d.id && "max-lg:hidden")}
          >
            {d.contenido}
          </EntradaDeTrazos>
        ))}
      </Deck>
    </div>
  );
}

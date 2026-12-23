"use client";

import type { CSSProperties } from "react";
import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import styles from "./tira-de-dias.module.css";

/**
 * `<TiraDeDias>` — los siete días de una semana sobre el cielo (Amanecer): una
 * pastilla de vidrio por día con su inicial, su número y un punto por deporte;
 * hoy, en tinta. UNA para la app: la pintan «Hoy» (`components/hoy/hoy-screen.tsx`,
 * cada día lo pone en foco con `?day=`) y la vista Semana del Calendario
 * (`vista-semana.tsx`, cada día abre su detalle). Lo que cambia entre las dos
 * son los datos de cada día (`href`, tipos de transición, `onNavigate`), no la
 * pieza.
 *
 * `elegido`: el día en foco, marcado con un aro (`.aro`) que se desliza de una
 * celda a otra con `translate` (las celdas son iguales: no hace falta medir).
 * Con hoy en foco, el aro se esconde detrás de su tinta. Sin `elegido`, no hay
 * aro (el Calendario no pone ningún día en foco).
 *
 * Los siete días caben SIEMPRE, sin scroll (21-dic-2026): por debajo de 344px
 * de caja se reparten el ancho y una diana invisible ensancha el toque
 * (`tira-de-dias.module.css`). Antes era un carrusel que, a 375, dejaba el
 * domingo cortado.
 */

export interface DiaDeLaTira {
  iso: string;
  /** «L», «M», «X»… */
  inicial: string;
  /** El día del mes. */
  numero: number;
  hoy: boolean;
  /** Un color por deporte del día (`disciplineColor`), en su orden. */
  colores: string[];
  /** Hay un evento ese día: el número va subrayado en latón. */
  evento?: boolean;
  /** Lo que dice el día a quien no lo ve. */
  etiqueta: string;
  title?: string;
  href: string;
  transitionTypes?: string[];
  scroll?: boolean;
  onNavigate?: () => void;
  /** `aria-current="date"`: el día en foco (Hoy) o el de hoy (Calendario). */
  actual?: boolean;
}

export function TiraDeDias({
  dias,
  elegido,
  className,
}: {
  dias: DiaDeLaTira[];
  elegido?: string;
  /** Su sitio en la maqueta de quien la pinta (el área de la rejilla del Calendario). */
  className?: string;
}) {
  const indiceElegido = elegido ? dias.findIndex((d) => d.iso === elegido) : -1;
  return (
    <nav className={cn(styles.tira, className)} aria-label="Días de la semana">
      {indiceElegido >= 0 && (
        <span
          aria-hidden
          className={styles.aro}
          data-en-hoy={dias[indiceElegido].hoy || undefined}
          style={{ "--indice": indiceElegido } as CSSProperties}
        />
      )}
      {dias.map((d) => (
        <Link
          key={d.iso}
          href={d.href}
          scroll={d.scroll}
          transitionTypes={d.transitionTypes}
          onNavigate={d.onNavigate}
          aria-current={d.actual ? "date" : undefined}
          aria-label={d.etiqueta}
          title={d.title}
          className={cn("pulsable vidrio-pastilla", styles.dia)}
          data-hoy={d.hoy || undefined}
        >
          <span className={styles.inicial} aria-hidden>
            {d.inicial}
          </span>
          <span className={cn(styles.numero, d.evento && styles.evento)} aria-hidden>
            {d.numero}
          </span>
          <span className={styles.puntos} aria-hidden>
            {d.colores.map((color) => (
              <span
                key={color}
                className={styles.punto}
                style={{ background: color }}
                // La forma dice el deporte además del color (deuteranopía: carrera y
                // ciclismo se confundían, QA 9-nov X-04): círculo, rombo, triángulo.
                data-forma={/natacion/.test(color) ? "triangulo" : /ciclismo/.test(color) ? "rombo" : "circulo"}
              />
            ))}
          </span>
        </Link>
      ))}
    </nav>
  );
}

/** Las iniciales de la semana, de lunes a domingo: no dependen de los datos. */
const INICIALES = ["L", "M", "X", "J", "V", "S", "D"];

/** La silueta de la tira para los esqueletos de Hoy y del Calendario: las mismas siete celdas. */
export function TiraDeDiasEsqueleto({ className }: { className?: string }) {
  return (
    <div className={cn(styles.tira, className)} aria-hidden>
      {INICIALES.map((inicial, i) => (
        <div key={i} className={cn("vidrio-pastilla", styles.dia)}>
          {/* Las MISMAS tres líneas que la celda de verdad (inicial, número y
              la fila de puntos), con su alto de línea: antes eran dos cajas
              sueltas y la tira crecía 4 px al llegar (transiciones, 23-dic). */}
          <span className={styles.inicial}>{inicial}</span>
          <span className={styles.numero}>
            <Skeleton className="inline-block h-[0.9em] w-[1.1em] align-middle" />
          </span>
          <span className={styles.puntos} />
        </div>
      ))}
    </div>
  );
}

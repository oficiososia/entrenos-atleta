"use client";

import { useEffect, useRef, type CSSProperties } from "react";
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
 * Por debajo de 360px los siete días con su suelo táctil de 44px no caben: la
 * tira scrollea con `scroll-snap` y se centra en el día en foco (o en hoy).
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
  const iEnFoco = indiceElegido >= 0 ? indiceElegido : dias.findIndex((d) => d.hoy);
  const tiraRef = useRef<HTMLElement | null>(null);

  // Centra la celda en foco SOLO si la tira scrollea de verdad (por debajo de
  // 360px): un `scrollIntoView` sobre algo que no scrollea sube por los
  // ancestros buscando qué desplazar y movería la pantalla entera al cargar.
  // Se le pregunta al navegador (`scrollWidth > clientWidth`) en vez de
  // deducirlo de un ancho.
  const claveDias = dias.map((d) => d.iso).join();
  useEffect(() => {
    const tira = tiraRef.current;
    if (!tira || iEnFoco < 0 || tira.scrollWidth <= tira.clientWidth) return;
    const celda = tira.querySelectorAll("a")[iEnFoco];
    celda?.scrollIntoView({ behavior: "instant", block: "nearest", inline: "center" });
  }, [claveDias, iEnFoco]);

  return (
    <nav ref={tiraRef} className={cn(styles.tira, className)} aria-label="Días de la semana">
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

/** La silueta de la tira para los esqueletos de Hoy y del Calendario: las mismas siete celdas. */
export function TiraDeDiasEsqueleto({ className }: { className?: string }) {
  return (
    <div className={cn(styles.tira, className)} aria-hidden>
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className={cn("vidrio-pastilla", styles.dia)}>
          <Skeleton className="h-3 w-3" />
          <Skeleton className="h-5 w-5" />
        </div>
      ))}
    </div>
  );
}

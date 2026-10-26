"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import styles from "./semanas.module.css";

/**
 * Una semana del calendario que se pliega con su flecha (petición del dueño,
 * 25-oct): en el móvil el mes entero desplegado era un scroll larguísimo, así
 * que solo viene abierta la semana EN CURSO y el resto enseña su cabecera
 * (número, fechas, sesiones). Plegada se apagan la forma, las filas y los días
 * — el CSS (`.semana[data-plegada]`), solo por debajo de 1024px: en escritorio
 * la semana es una fila de ocho columnas y se ve siempre entera.
 *
 * El botón cubre la franja de la cabecera (44px de suelo táctil) y va encima
 * del texto, que lo pinta el servidor (`CabeceraDeSemana`).
 *
 * `data-animar` se pone al primer toque, no al cargar: así lo que se despliega
 * entra con un fundido corto (`semanas.module.css`), pero la semana en curso,
 * que ya viene abierta, no parpadea al abrir la pantalla.
 */
export function SemanaPlegable({
  abierta: abiertaInicial,
  etiqueta,
  lunes,
  tour,
  children,
}: {
  abierta: boolean;
  /** Su ancla en el recorrido del tutorial (`components/bienvenida/recorrido.ts`). */
  tour?: string;
  /** «Semana del 28 sep al 4 oct». */
  etiqueta: string;
  lunes: string;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  const [tocada, setTocada] = useState(false);
  const id = useId();
  return (
    <section
      id={id}
      className={styles.semana}
      aria-label={etiqueta}
      data-lunes={lunes}
      data-plegada={abierta ? undefined : ""}
      data-animar={tocada ? "" : undefined}
      data-tour={tour}
    >
      <button
        type="button"
        className={styles.plegar}
        aria-expanded={abierta}
        aria-controls={id}
        aria-label={`${abierta ? "Plegar" : "Desplegar"} la ${etiqueta.charAt(0).toLowerCase()}${etiqueta.slice(1)}`}
        onClick={() => {
          setTocada(true);
          setAbierta((v) => !v);
        }}
      >
        <ChevronDown className={styles.plegarIcono} aria-hidden />
      </button>
      {children}
    </section>
  );
}

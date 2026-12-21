import { cn } from "@/lib/utils";

import styles from "./interruptor.module.css";

/**
 * El dibujo del interruptor iOS (21-dic-2026): carril verde al encender y el
 * botón blanco que se desliza con el muelle de la casa. Es SOLO el dibujo
 * (`aria-hidden`): el control es el botón de la fila que lo lleva, con
 * `role="switch"` y `aria-checked`, para que toda la fila se pueda pulsar y el
 * lector de pantalla lea el título de la fila. Antes Tiempo y Grupo pintaban
 * cada uno el suyo, con medidas y colores distintos.
 */
export function Interruptor({ encendido, className }: { encendido: boolean; className?: string }) {
  return (
    <span className={cn(styles.carril, className)} data-on={encendido} aria-hidden>
      <span className={styles.boton} />
    </span>
  );
}

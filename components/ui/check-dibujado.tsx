"use client";

import { useEntradaDeTrazos } from "@/components/forma/entrada-de-trazos";
import { cn } from "@/lib/utils";

import styles from "./check-dibujado.module.css";

/**
 * Un check que se dibuja al aparecer (~320ms) y, con `celebrar`, un destello
 * latón a su alrededor una sola vez. Es decorativo (`aria-hidden`): quien lo
 * pinta dice el estado con palabras (el nombre del botón, el chip, el aviso).
 *
 * Lo usa «Marcar hecho» (`components/agenda/estado-de-la-sesion.tsx`). Se
 * vuelve a dibujar cada vez que se MONTA en el navegador: para repetirlo,
 * quien lo pinta lo desmonta o le cambia la `key`.
 *
 * El check está DIBUJADO por defecto: el trazo que se dibuja es una entrada
 * (`components/forma/entrada.ts`) que solo se pone si va a correr. El que
 * llega en el HTML del servidor (los días hechos del Calendario) ya se ha
 * visto entero y se queda como está.
 */
export function CheckDibujado({
  size = 20,
  celebrar = false,
  className,
}: {
  size?: number;
  celebrar?: boolean;
  className?: string;
}) {
  const entrada = useEntradaDeTrazos();
  return (
    <span ref={entrada} className={cn(styles.check, className)} data-celebra={celebrar || undefined} aria-hidden>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path
          className={styles.trazo}
          data-trazo="check"
          d="M5 12.5l4.5 4.5L19 7.5"
          pathLength={1}
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

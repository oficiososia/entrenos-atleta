import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import styles from "./cielo.module.css";

/**
 * `<Cielo>` — el cielo de amanecer de arriba de las pantallas principales
 * (Amanecer, 2-nov-2026): el degradado `--cielo` que se funde con el fondo y el
 * halo `--cielo-sol` que respira. UNO para toda la app; los estilos y el porqué,
 * en `cielo.module.css`. Decorativo (`aria-hidden`) y de servidor.
 *
 * Dos formas de ponerlo:
 *  · Con `children`: envuelve a la pantalla y le pone el contexto
 *    (`position` + `isolation`), de lado a lado del área de la ruta y por
 *    detrás del `<Page>`. Así lo usan Calendario, el detalle del día y
 *    Analítica (página y `loading.tsx`).
 *  · Sin `children`: solo el cielo, para una caja que YA es el contexto (con
 *    `position: relative` e `isolation: isolate`): la columna de Hoy y la vista
 *    del chat, que no admiten un envoltorio más.
 *
 * `alto`: «medio» (340 → 400 desde 640 px) casi siempre; «largo» (430), Hoy;
 * «corto» (200 → 240 desde 1024 px), el chat y las subpantallas de Ajustes;
 * «pantalla» (100svh), las pantallas de entrada fuera de la app
 * (`components/entrada/marco-de-entrada.tsx`).
 *
 * `data-cielo` lo lee el shell para dejar que el cielo llegue bajo la barra de
 * estado (`.topInset` en `components/ui/shell.module.css`).
 */
export function Cielo({
  alto = "medio",
  children,
}: {
  alto?: "medio" | "largo" | "corto" | "pantalla";
  children?: ReactNode;
}) {
  const cielo = (
    <span className={cn(styles.cielo, styles[alto])} aria-hidden data-cielo>
      <span className={styles.sol} />
    </span>
  );
  if (children === undefined) return cielo;
  return (
    <div className={styles.lienzo}>
      {cielo}
      {children}
    </div>
  );
}

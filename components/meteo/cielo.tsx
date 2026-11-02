import type { ReactNode } from "react";

import type { Cielo } from "@/lib/meteo/cielo";
import { Page } from "@/components/layout/layouts";

import styles from "./cielo.module.css";

/**
 * EL CIELO DE FONDO de «El tiempo» y «Comparar» (encargo 6, 2-nov-2026): el
 * lienzo de la ruta (`<Page>`) sobre un degradado que cambia con el estado y el
 * momento del día (`lib/meteo/cielo.ts`); los colores y el contraste medido, en
 * `cielo.module.css`. Va en lugar del `<Page>` de la ruta, como primer hijo
 * del área de desplazamiento del shell, para cubrirla de lado a lado.
 *
 * `TARJETA`: la tarjeta translúcida con desenfoque (sólida si el navegador no
 * lo soporta) que va encima del cielo. Sin hooks.
 */
export const TARJETA = styles.tarjeta;

export function CieloDeFondo({ cielo, children }: { cielo: Cielo | null; children: ReactNode }) {
  const estado = cielo?.estado ?? "nubes";
  const momento = cielo?.momento ?? "dia";
  return (
    <div className={styles.cielo} data-cielo data-estado={estado} data-momento={momento}>
      {/* La clave hace que el cielo nuevo entre con un fundido al cambiar de día o de sitio. */}
      <span key={`${estado}-${momento}`} className={styles.fondo} aria-hidden />
      <Page>{children}</Page>
    </div>
  );
}

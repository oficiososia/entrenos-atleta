import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/utils";

import styles from "./select.module.css";

/**
 * El desplegable de la app, UNO para todas las pantallas (21-dic-2026, «estilo
 * iOS»): relleno suave sin marco, el chevron doble de iOS, foco con el halo
 * latón del campo de texto y la letra de la fila.
 *
 * Por dentro es un `<select>` de verdad —el formulario lo lee, el teclado y el
 * lector de pantalla lo entienden (`combobox`), y en el móvil abre la ruleta
 * nativa, que ahí es mejor que cualquier lista pintada—. Con ratón, donde el
 * navegador lo deja (`appearance: base-select`), el menú es nuestro: material
 * con desenfoque y un check en la opción elegida (`select.module.css`).
 *
 * `tamano="compacto"` (36 de caja) para filas y barras de filtros; el normal
 * mide lo que el campo de texto (`--control-alto`, 48) para ir a su lado.
 */
export function Select({
  className,
  children,
  tamano = "normal",
  ...rest
}: ComponentPropsWithRef<"select"> & { tamano?: "normal" | "compacto" }) {
  return (
    <span className={styles.caja}>
      <select className={cn(styles.select, tamano === "compacto" && styles.compacto, className)} {...rest}>
        {children}
      </select>
      <svg
        aria-hidden
        className={styles.chevron}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5" />
      </svg>
    </span>
  );
}

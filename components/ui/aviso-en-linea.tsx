import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import styles from "./aviso-en-linea.module.css";

/**
 * Un aviso DENTRO de la pantalla (21-dic-2026, «profesionalizar los banners»):
 * la misma gramática que los avisos pasajeros (`avisos.tsx`) —icono de color
 * en su círculo, título en negrita, una línea de detalle y, si el texto pide
 * hacer algo, un botón de verdad—, pero sobre una tarjeta opaca teñida con el
 * color de su estado (no flota, así que no lleva desenfoque:
 * `docs/rediseno-efectos.md`).
 *
 * Lo usan la fuerza guiada («las series aún no se guardan»), el aviso de Garmin
 * de «Entrenos en tu reloj» y el error de los consentimientos.
 *
 * Accesibilidad: un error es `role="alert"` (se anuncia al aparecer); lo demás,
 * `role="status"`, salvo que quien lo pinta pida `role="note"` (un aviso fijo
 * que no aparece de pronto). El texto va en `--color-fg` sobre el tinte al
 * 10 % (≥ 7:1) y el icono en el «-text» de su estado (AA).
 */
export type TonoDeAviso = "exito" | "dato" | "advertencia" | "error";

export function AvisoEnLinea({
  tono,
  titulo,
  children,
  accion,
  role,
  className,
}: {
  tono: TonoDeAviso;
  titulo: ReactNode;
  /** La línea de detalle. */
  children?: ReactNode;
  /** Un botón o enlace (ya con su estilo) para lo que el texto pide hacer. */
  accion?: ReactNode;
  role?: "alert" | "status" | "note";
  className?: string;
}) {
  return (
    <div
      role={role ?? (tono === "error" ? "alert" : "status")}
      className={cn(styles.aviso, styles[tono], className)}
    >
      <span className={styles.icono} aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          {ICONO[tono]}
        </svg>
      </span>
      <div className={styles.contenido}>
        <p className={styles.titulo}>{titulo}</p>
        {children ? <div className={styles.detalle}>{children}</div> : null}
        {accion ? <div className={styles.accion}>{accion}</div> : null}
      </div>
    </div>
  );
}

const ICONO: Record<TonoDeAviso, ReactNode> = {
  exito: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  dato: (
    <>
      <path d="M12 11v6" />
      <path d="M12 7.2v.1" />
    </>
  ),
  advertencia: (
    <>
      <path d="M12 7v6" />
      <path d="M12 16.8v.1" />
    </>
  ),
  error: <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" />,
};

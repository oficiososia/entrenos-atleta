import Link from "next/link";

import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";

import styles from "./hoy.module.css";

/**
 * «Nota del entrenador» (handoff de Nexo): avatar Noche con sus iniciales, su
 * nombre, «tu entrenador · hace 2 h» y el texto. Sin filete lateral de acento.
 * Qué mensaje es, en `lib/athlete/nota-del-entrenador.ts`; sin nota, nada.
 *
 * Toda la tarjeta lleva al hilo (pestaña Coach), que es donde se contesta.
 */
export function NotaDelEntrenadorVista({ nota }: { nota: NotaDelEntrenador | null }) {
  if (!nota) return null;
  return (
    <Link href="/coach" className={`pulsable pulsable-tarjeta ${styles.nota}`} aria-label={`Mensaje de ${nota.nombre}, ${nota.cuando}: ${nota.texto}`}>
      <span className={styles.notaCabeza}>
        <span className={styles.notaAvatar} aria-hidden>
          {nota.iniciales}
        </span>
        <span className={styles.notaQuien}>
          <span className={styles.notaNombre}>{nota.nombre}</span>
          {/* Sin su nombre, la línea de arriba ya dice «Tu entrenador». */}
          <span className={styles.notaCuando}>
            {nota.iniciales ? `tu entrenador · ${nota.cuando}` : nota.cuando}
          </span>
        </span>
      </span>
      <span className={styles.notaTexto}>{nota.texto}</span>
    </Link>
  );
}

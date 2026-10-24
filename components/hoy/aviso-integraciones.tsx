import Link from "next/link";
import { ChevronRight, Watch } from "lucide-react";

import styles from "./hoy.module.css";

/**
 * Aviso en «Hoy» de que no tiene intervals.icu conectado: lleva al asistente
 * de `/integraciones`. Mismo patrón que `AvisoMiSemana`: desaparece en cuanto
 * conecta. Lo decide `sinNingunaConexion` (`lib/integraciones/pasos.ts`).
 */
export function AvisoIntegraciones({ mostrar }: { mostrar: boolean }) {
  if (!mostrar) return null;

  return (
    <Link
      href="/integraciones"
      className={styles.dondeEntrenar}
      style={{ ["--disc" as string]: "var(--color-brand)" }}
    >
      <span className={styles.dondeEntrenarIcon}>
        <Watch className="size-4.5" aria-hidden />
      </span>
      <span className={styles.dondeEntrenarTexto}>
        <span className={styles.dondeEntrenarTitulo}>Conecta tu reloj</span>
        <span className={styles.dondeEntrenarDetalle}>
          Para que los entrenos te lleguen solos · paso a paso
        </span>
      </span>
      <ChevronRight className={`size-4 ${styles.dondeEntrenarChevron}`} aria-hidden />
    </Link>
  );
}

import Link from "next/link";
import { ChevronRight, CalendarRange } from "lucide-react";

import styles from "./hoy.module.css";

/**
 * Aviso en «Hoy» de que falta la disponibilidad del atleta.
 *
 * Es un aviso y no un enlace fijo a propósito: **desaparece en cuanto se
 * rellena**. Un acceso permanente a un formulario que ya está completo es ruido
 * en la pantalla que el atleta abre todos los días.
 *
 * Y se dispara con `weekly_hours_target`, no con cualquier hueco, porque es el
 * input número uno del reparto de horas: sin él el sembrador asume 7 h/semana
 * de principiante y todo el plan cuelga de una cifra inventada. Los demás
 * campos degradan menos, y pedirlos aquí convertiría el aviso en un regaño
 * permanente.
 */
export function AvisoMiSemana({ faltanHoras }: { faltanHoras: boolean }) {
  if (!faltanHoras) return null;

  return (
    <Link
      href="/ajustes/disponibilidad"
      className={styles.dondeEntrenar}
      style={{ ["--disc" as string]: "var(--color-warning)" }}
    >
      <span className={styles.dondeEntrenarIcon}>
        <CalendarRange className="size-4.5" aria-hidden />
      </span>
      <span className={styles.dondeEntrenarTexto}>
        <span className={styles.dondeEntrenarTitulo}>Tu plan no sabe de cuánto dispones</span>
        <span className={styles.dondeEntrenarDetalle}>
          Dinos tus horas y tus días · 1 minuto
        </span>
      </span>
      <ChevronRight className={`size-4 ${styles.dondeEntrenarChevron}`} aria-hidden />
    </Link>
  );
}

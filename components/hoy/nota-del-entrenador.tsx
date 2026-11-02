import Link from "next/link";

import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

import styles from "./hoy.module.css";

/**
 * La nota del entrenador en «Hoy» (Amanecer, 2-nov-2026): una tarjeta de
 * vidrio con su avatar en el color del entrenador (`--color-coach`), «Borja ·
 * tu entrenador · hace 2 h» y su último mensaje. Qué mensaje es, en
 * `lib/athlete/nota-del-entrenador.ts`; sin nota, nada.
 *
 * Toda la tarjeta lleva al hilo (pestaña Coach), que es donde se contesta.
 */
export function NotaDelEntrenadorVista({ nota }: { nota: NotaDelEntrenador | null }) {
  if (!nota) return null;
  return (
    <Link
      href="/coach"
      className={cn("pulsable pulsable-tarjeta vidrio", styles.nota)}
      aria-label={`Mensaje de ${nota.nombre || "tu entrenador"}, ${nota.cuando}: ${nota.texto}`}
    >
      <span className={styles.notaAvatar} aria-hidden>
        {nota.iniciales || <Icon name="coach" size={18} />}
      </span>
      <span className={styles.notaCuerpo}>
        {/* Sin su nombre, la línea dice «Tu entrenador» a secas. */}
        <span className={styles.notaQuien}>
          {nota.nombre ? `${nota.nombre} · tu entrenador` : "Tu entrenador"}
          <span className={styles.notaCuando}> · {nota.cuando}</span>
        </span>
        <span className={styles.notaTexto}>{nota.texto}</span>
      </span>
    </Link>
  );
}

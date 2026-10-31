import Link from "next/link";
import { ChevronRight } from "lucide-react";

import styles from "./hoy.module.css";

/** La cabecera de una sección del panel: título fuera de la caja y, a la derecha, su enlace. */
export function CabezaDeSeccion({
  id,
  titulo,
  sub,
  enlace,
}: {
  id: string;
  titulo: string;
  sub?: string;
  enlace?: { href: string; texto: string };
}) {
  return (
    <div className={styles.sectionHead}>
      <h2 id={id} className={styles.sectionTitle}>
        {titulo}
        {sub && <span className={styles.sectionSub}>{sub}</span>}
      </h2>
      {enlace && (
        <Link href={enlace.href} className={`pulsable ${styles.sectionLink}`}>
          {enlace.texto}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

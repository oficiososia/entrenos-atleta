import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { AyudaDeTermino } from "@/components/ayuda/ayuda-de-termino";
import type { ClaveDeTermino } from "@/lib/ayuda/glosario";

import styles from "./hoy.module.css";

/**
 * La cabecera de una sección del panel: título fuera de la caja y, a la
 * derecha, su enlace. Con `ayuda`, el «?» del glosario junto al título
 * (`components/ayuda/ayuda-de-termino.tsx`), fuera del `<h2>` para que el
 * título no cambie de nombre accesible.
 */
export function CabezaDeSeccion({
  id,
  titulo,
  sub,
  enlace,
  ayuda,
}: {
  id: string;
  titulo: string;
  sub?: string;
  enlace?: { href: string; texto: string };
  ayuda?: ClaveDeTermino;
}) {
  return (
    <div className={styles.sectionHead}>
      <div className="flex min-w-0 items-center">
        <h2 id={id} className={styles.sectionTitle}>
          {titulo}
          {sub && <span className={styles.sectionSub}>{sub}</span>}
        </h2>
        {ayuda && <AyudaDeTermino termino={ayuda} className="-ml-1.5" />}
      </div>
      {enlace && (
        <Link href={enlace.href} className={`pulsable ${styles.sectionLink}`}>
          {enlace.texto}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

import Link from "next/link";

import { etiquetasDelDia } from "@/lib/meteo/vista-del-dia";
import { casillaClassName } from "@/components/ui/casilla";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";

import styles from "./mis-rutas.module.css";

/**
 * LOS DÍAS DE LA PREVISIÓN de «Mis rutas» (el detalle y la comparativa): hoy y
 * los seis siguientes, como chips (`casillaClassName`) en la fila deslizable
 * común. Cada uno es un ENLACE a la misma pantalla con su `?dia=` (lleva solo
 * la fecha, nada privado): el servidor vuelve a leer la previsión de ese día,
 * de la misma petición en caché. Las direcciones llegan ya hechas (`href`).
 * Sin hooks: vale en servidor y en cliente.
 */
export function DiasDeLaRuta({ dias, fecha }: { dias: readonly { fecha: string; href: string }[]; fecha: string }) {
  return (
    <DesplazableHorizontal
      etiqueta="Día"
      anteriores="Ver días anteriores"
      siguientes="Ver días siguientes"
      clasePista={styles.diasPista}
    >
      {dias.map((d, i) => {
        const e = etiquetasDelDia(d.fecha);
        const activo = d.fecha === fecha;
        return (
          <Link
            key={d.fecha}
            href={d.href}
            replace
            scroll={false}
            aria-current={activo ? "date" : undefined}
            aria-label={i === 0 ? `Hoy, ${e.larga}` : e.larga}
            className={casillaClassName(activo)}
          >
            {i === 0 ? "Hoy" : e.corta}
          </Link>
        );
      })}
    </DesplazableHorizontal>
  );
}

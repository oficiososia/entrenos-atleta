import Link from "next/link";
import { ChevronRight, Dumbbell, Timer, Waves } from "lucide-react";

import { disciplineColor } from "@/lib/design/tokens";
import { sugerenciaParaSesion, type SesionDelDia } from "@/lib/instalaciones/desde-entreno";
import type { TipoInstalacion } from "@/lib/instalaciones/tipos";

import styles from "./hoy.module.css";

/**
 * «Dónde entrenar hoy» — la franja que une la sesión del día con el buscador
 * de instalaciones.
 *
 * Existe porque una pestaña propia habría metido una sexta entrada en un shell
 * de cinco, y porque el valor de esta pantalla no es «busca sitios» sino «hoy
 * te toca esto, y aquí está el sitio». Por eso el enlace ya lleva el tipo
 * elegido: el atleta no tiene que traducir «natación» a «piscina».
 *
 * No se pinta en día de descanso ni en día de bici. Lo segundo no es un
 * olvido: a la bici no se va a una instalación, y hasta que existan las rutas
 * es más honesto callar que mandarlo a una lista vacía.
 */

const ICONO: Record<TipoInstalacion, typeof Waves> = {
  piscina: Waves,
  gimnasio: Dumbbell,
  "pista-atletismo": Timer,
};

export function BannerDondeEntrenar({ sesion }: { sesion: SesionDelDia | null }) {
  const sugerencia = sugerenciaParaSesion(sesion);
  if (sugerencia === null) return null;

  const Icono = ICONO[sugerencia.tipo];
  // El gimnasio no tiene color de disciplina en el sistema (la fuerza no es
  // una de las tres), así que cae a la marca — igual que en /instalaciones.
  const color =
    sesion?.discipline != null ? disciplineColor(sesion.discipline) : "var(--color-brand)";

  return (
    <Link
      href={`/instalaciones?tipo=${sugerencia.tipo}`}
      className={styles.dondeEntrenar}
      style={{ ["--disc" as string]: color }}
    >
      <span className={styles.dondeEntrenarIcon}>
        <Icono className="size-4.5" aria-hidden />
      </span>
      <span className={styles.dondeEntrenarTexto}>
        <span className={styles.dondeEntrenarTitulo}>{sugerencia.titulo}</span>
        <span className={styles.dondeEntrenarDetalle}>{sugerencia.detalle}</span>
      </span>
      <ChevronRight className={`size-4 ${styles.dondeEntrenarChevron}`} aria-hidden />
    </Link>
  );
}

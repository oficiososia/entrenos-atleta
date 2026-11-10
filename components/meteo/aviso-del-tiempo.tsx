import type { ReactNode } from "react";
import { CloudOff, type LucideIcon } from "lucide-react";

import styles from "./tiempo.module.css";

/**
 * EL PATRÓN DE LOS ESTADOS DEL TIEMPO que no son el tiempo: la invitación a
 * guardarlo (`invitacion-al-tiempo.tsx`) y «No se ha podido cargar el tiempo».
 * La tarjeta de vidrio de Amanecer (`vidrio concentrica`, como las de «Hoy»), el icono en su pastilla a la izquierda, un título corto, como
 * mucho una línea secundaria y, si las hay, las acciones. Nunca una caja
 * blanca con una frase suelta. Sin hooks: vale en servidor y en cliente.
 */
export function AvisoDelTiempo({
  icono: Icono,
  titulo,
  detalle,
  acciones,
  pie,
  tono = "normal",
}: {
  icono: LucideIcon;
  titulo: string;
  /** Una línea, corta y concreta. */
  detalle?: ReactNode;
  acciones?: ReactNode;
  /** Debajo de las acciones: p. ej. por qué no se ha podido usar la ubicación. */
  pie?: ReactNode;
  tono?: "normal" | "fallo";
}) {
  return (
    <div className={`vidrio concentrica ${styles.aviso}`} data-tono={tono} role={tono === "fallo" ? "alert" : undefined}>
      <span className={styles.avisoIcono} aria-hidden>
        <Icono className="size-5" />
      </span>
      <div className={styles.avisoCuerpo}>
        <p className={styles.avisoTitulo}>{titulo}</p>
        {detalle ? <p className={styles.avisoDetalle}>{detalle}</p> : null}
        {acciones ? <div className={styles.avisoAcciones}>{acciones}</div> : null}
        {pie}
      </div>
    </div>
  );
}

/** Open-Meteo no ha contestado: se dice, con el mismo patrón, y no tumba la pantalla. */
export function TiempoSinCargar() {
  return <AvisoDelTiempo icono={CloudOff} titulo="No se ha podido cargar el tiempo" detalle="Vuelve a mirarlo en un rato" tono="fallo" />;
}

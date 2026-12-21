import type { ReactNode } from "react";

import styles from "./grupo.module.css";

/**
 * Lo de arriba de `/grupo`, sobre el cielo (Amanecer, boceto «Grupo»): el
 * nombre del grupo, «Tu grupo» en display y lo que compartes. La pintan la
 * página y su `loading.tsx`, para que la carga y la pantalla tengan el MISMO
 * arriba y nada salte al resolverse (en la carga, el nombre aún no se sabe).
 */
export function CabeceraDelGrupo({
  nombre,
  estado,
  accion,
}: {
  /** El nombre del grupo; sin él (no se sabe, o no lo tiene), solo «Tu grupo». */
  nombre?: ReactNode;
  estado?: ReactNode;
  /** El botón de «Qué compartes» (`BotonAjustesDelGrupo`). */
  accion?: ReactNode;
}) {
  return (
    <header className={`cabecera-marca ${styles.cabecera}`}>
      <div className="min-w-0">
        {nombre ? <p className={styles.antetitulo}>{nombre}</p> : null}
        <h1 className={styles.titulo}>Tu grupo</h1>
        {estado ? <p className={styles.subtitulo}>{estado}</p> : null}
      </div>
      {accion}
    </header>
  );
}

import type { ReactNode } from "react";

import styles from "./semanas.module.css";

/**
 * `<AvisoDeSemana>` — el aviso de una semana sin nada («Sin entrenos esta
 * semana», con cuándo sigue el plan o «Habla con tu entrenador»), con la
 * forma de las demás tarjetas de la vista Semana (21-dic-2026).
 *
 * Es una tarjeta de vidrio compacta, como «La semana pasada»: icono en su
 * cuadradito de acento, título, una línea y la acción. Antes era el
 * `<EmptyState>` genérico —filete fino sin fondo, centrado y alto—, que en
 * escritorio flotaba sin tarjeta junto a otra que sí la tenía y en el móvil
 * quedaba debajo de siete días vacíos, donde nadie llegaba.
 *
 * Dónde va lo decide `vista-semana.tsx`: en el móvil, justo debajo de la
 * tira (antes de la lista); en escritorio, en la columna de la derecha.
 */
export function AvisoDeSemana({
  icono,
  titulo,
  texto,
  accion,
}: {
  icono: ReactNode;
  titulo: string;
  texto: string;
  accion?: ReactNode;
}) {
  return (
    <section className={`vidrio ${styles.aviso}`} aria-labelledby="aviso-de-semana-titulo">
      <span className={styles.avisoIcono} aria-hidden>
        {icono}
      </span>
      <div className={styles.avisoTexto}>
        <h2 id="aviso-de-semana-titulo" className={styles.avisoTitulo}>
          {titulo}
        </h2>
        <p className={styles.avisoDescripcion}>{texto}</p>
      </div>
      {accion ? <div className={styles.avisoAccion}>{accion}</div> : null}
    </section>
  );
}

import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";

import styles from "./lesiones.module.css";

/**
 * «Dolor 0-10» de la sesión — once botones táctiles (44px), no un deslizador.
 * Radios nativos sin estado: valen igual en la hoja de «Hoy» (cliente) que en
 * la tarjeta del día (servidor), y viajan en el `FormData` como `dolor`, que
 * es lo que lee `saveAssignmentFeedback`. Solo se pinta si tiene una lesión
 * abierta (`pideDolor`); sin tocar ninguno, no se apunta nada.
 *
 * Con MÁS DE UNA lesión abierta, encima elige a cuál va (`dolor_lesion`,
 * decisión del entrenador del 24-oct-2026); viene marcada la más reciente.
 */
export function CampoDolor({
  id,
  guardado,
  lesiones = [],
}: {
  id: string;
  guardado: number | null;
  /** Las lesiones que piden el dolor; el selector solo sale con más de una. */
  lesiones?: readonly LesionParaElDolor[];
}) {
  const labelId = `dolor-${id}`;
  const lesionId = `dolor-lesion-${id}`;
  return (
    <>
      {lesiones.length > 1 && (
        <div className={styles.dolorLesiones} role="radiogroup" aria-labelledby={lesionId}>
          <span className={styles.dolorLabel} id={lesionId}>
            Lesión
          </span>
          {lesiones.map((l, i) => (
            <label key={l.id} className={styles.dolorCell}>
              <input type="radio" name="dolor_lesion" value={l.id} defaultChecked={i === 0} className={styles.dolorInput} />
              <span className={`pulsable ${styles.dolorLesion}`}>{l.etiqueta}</span>
            </label>
          ))}
        </div>
      )}
      <span className={styles.dolorLabel} id={labelId}>
        Dolor
      </span>
      <div className={styles.dolorGrid} role="radiogroup" aria-labelledby={labelId}>
        {Array.from({ length: 11 }, (_, i) => (
          <label key={i} className={styles.dolorCell}>
            <input
              type="radio"
              name="dolor"
              value={i}
              defaultChecked={guardado === i}
              className={styles.dolorInput}
              aria-label={`Dolor ${i}`}
            />
            <span className={`pulsable ${styles.dolor}`} aria-hidden>
              {i}
            </span>
          </label>
        ))}
      </div>
    </>
  );
}

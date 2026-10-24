import styles from "./lesiones.module.css";

/**
 * «Dolor 0-10» de la sesión — once botones táctiles (44px), no un deslizador.
 * Radios nativos sin estado: valen igual en la hoja de «Hoy» (cliente) que en
 * la tarjeta del día (servidor), y viajan en el `FormData` como `dolor`, que
 * es lo que lee `saveAssignmentFeedback`. Solo se pinta si tiene una lesión
 * abierta (`pideDolor`); sin tocar ninguno, no se apunta nada.
 */
export function CampoDolor({ id, guardado }: { id: string; guardado: number | null }) {
  const labelId = `dolor-${id}`;
  return (
    <>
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
            <span className={styles.dolor} aria-hidden>
              {i}
            </span>
          </label>
        ))}
      </div>
    </>
  );
}

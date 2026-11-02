import styles from "./escala-de-diez.module.css";

/**
 * `<EscalaDeDiez>` — once botones táctiles del 0 al 10, no un deslizador: el
 * esfuerzo percibido (RPE) y el dolor de la sesión, que son el MISMO gesto
 * («¿cuánto, del 0 al 10?») y por eso el mismo control. Radios nativos: viajan
 * en el `FormData` con su `name` y valen sin JS.
 *
 * Sin estado ni hooks: controlado (`valor` + `onCambio`, el RPE de la hoja,
 * que enseña la pista del valor) o suelto (`defecto`, el dolor). No hay valor
 * preseleccionado salvo el que ya se guardó: uno por defecto sería un dato del
 * atleta INVENTADO.
 */
export function EscalaDeDiez({
  name,
  etiquetaId,
  nombreDe,
  valor,
  onCambio,
  defecto,
  className,
}: {
  name: string;
  /** El id del rótulo visible del grupo. */
  etiquetaId: string;
  /** El nombre accesible de cada valor («3 · Suave», «Dolor 3»). */
  nombreDe: (i: number) => string;
  valor?: number | null;
  onCambio?: (i: number) => void;
  defecto?: number | null;
  className?: string;
}) {
  const controlado = onCambio !== undefined;
  return (
    <div className={className ? `${styles.escala} ${className}` : styles.escala} role="radiogroup" aria-labelledby={etiquetaId}>
      {Array.from({ length: 11 }, (_, i) => (
        <label key={i} className={styles.celda}>
          <input
            type="radio"
            name={name}
            value={i}
            className={styles.input}
            aria-label={nombreDe(i)}
            {...(controlado
              ? { checked: valor === i, onChange: () => onCambio(i) }
              : { defaultChecked: defecto === i })}
          />
          <span className={`pulsable ${styles.valor}`} aria-hidden>
            {i}
          </span>
        </label>
      ))}
    </div>
  );
}

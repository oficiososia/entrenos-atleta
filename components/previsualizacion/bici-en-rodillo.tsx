import { PerfilDeZonas } from "@/components/hoy/perfil-de-zonas-vista";
import { duracionAlMinuto } from "@/lib/duracion";
import { biciARodillo, type EntradaRodillo, type ReglasDelRodillo } from "@/lib/workouts/bici-a-rodillo";

import styles from "./bici-en-rodillo.module.css";

/**
 * «HACERLO EN RODILLO», ANTES Y DESPUÉS (encargo del 21-dic-2026). La sesión
 * de bici tal y como la escribió el entrenador y la misma pasada a rodillo
 * (`biciARodillo`, reglas en `docs/bici-a-rodillo.md`), con su resumen de una
 * o dos líneas y los consejos para hacerla bien.
 *
 * PREPARADO, SIN CONECTAR: todavía no lo pinta ninguna pantalla. Cuando se
 * enchufe, irá en la previsualización de la sesión de bici, detrás del botón
 * «Hacerlo en rodillo». Es un componente de servidor: no tiene estado.
 */
export function BiciEnRodillo({ entrada, reglas }: { entrada: EntradaRodillo; reglas?: ReglasDelRodillo }) {
  const r = biciARodillo(entrada, reglas);

  if (!r.convertible) {
    return (
      <section className={styles.rodillo} aria-label="Hacerlo en rodillo">
        <p className={styles.sinConvertir}>{r.explicacion}</p>
      </section>
    );
  }

  return (
    <section className={styles.rodillo} aria-label="Hacerlo en rodillo">
      <div className={styles.versiones}>
        <figure className={styles.version}>
          <figcaption className={styles.cabecera}>
            <span>En la calle</span>
            <span className={styles.duracion}>
              {duracionAlMinuto(r.calle.duracionS)}
              {r.calle.conBajadas ? " + bajadas" : ""}
            </span>
          </figcaption>
          {r.propuesta ? <p className={styles.texto}>Va en texto, sin pasos.</p> : <PerfilDeZonas structure={entrada.structure} />}
        </figure>
        <figure className={styles.version} data-rodillo>
          <figcaption className={styles.cabecera}>
            <span>En rodillo</span>
            <span className={styles.duracion}>{duracionAlMinuto(r.rodillo.duracionS)}</span>
          </figcaption>
          <PerfilDeZonas structure={r.structure} />
        </figure>
      </div>
      <div className={styles.resumen}>
        {r.resumen.map((linea, i) => (
          <p key={i} className={i === 0 ? styles.principal : styles.secundaria}>
            {linea}
          </p>
        ))}
      </div>
      {r.avisos.length > 0 ? (
        <details className={styles.avisos}>
          <summary>Para hacerla bien</summary>
          <ul>
            {r.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

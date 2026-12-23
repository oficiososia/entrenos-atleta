import type { CSSProperties } from "react";

import styles from "./chat.module.css";

/**
 * El esqueleto de una conversación mientras carga, con la MISMA forma que la
 * pantalla real (las mismas clases de marco, barra, hilo y campo): al llegar
 * los datos se funde con ella sin que nada cambie de sitio.
 */

const FILAS: ({ dia: true } | { mio: boolean; ancho: string; alto?: number })[] = [
  { dia: true },
  { mio: false, ancho: "62%" },
  { mio: false, ancho: "44%" },
  { mio: true, ancho: "56%" },
  { mio: false, ancho: "70%", alto: 58 },
  { mio: true, ancho: "38%" },
  { dia: true },
  { mio: false, ancho: "66%" },
];

export function EsqueletoDelChat({ conAvatares = false }: { conAvatares?: boolean }) {
  return (
    <div className={styles.pantalla} data-chat aria-busy="true">
      <div className={styles.marco}>
        <div className={styles.cabeza}>
          <div className={`${styles.vidrio} ${styles.barra}`}>
            <span />
            <div className={styles.quien}>
              <div className={`esqueleto ${styles.esqRedondo}`} />
              <div className={`esqueleto ${styles.esqNombre}`} />
            </div>
            <span />
          </div>
        </div>

        <div className={styles.hilo}>
          <div className={styles.hiloDentro}>
            <div className={styles.tope} />
            <p className="sr-only" role="status">
              Cargando la conversación
            </p>
            <div aria-hidden>
              {FILAS.map((f, i) =>
                "dia" in f ? (
                  <div key={i} className={`esqueleto ${styles.esqDia}`} />
                ) : (
                  <div key={i} className={styles.esqFila} data-mio={f.mio || undefined}>
                    {conAvatares && !f.mio ? <div className={`esqueleto ${styles.esqAvatar}`} /> : null}
                    <div
                      className={`esqueleto ${styles.esqBurbuja}`}
                      style={{ width: f.ancho, height: f.alto, "--brillo-retraso": `${i * 0.1}s` } as CSSProperties}
                    />
                  </div>
                ),
              )}
            </div>
          </div>
        </div>

        <div className={`${styles.vidrio} ${styles.pie}`} aria-hidden>
          <div className={styles.pieDentro}>
            <div className={styles.escribir}>
              <div className={styles.esqMas} />
              <div className={styles.esqCampo} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

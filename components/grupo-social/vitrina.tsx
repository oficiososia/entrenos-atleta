"use client";

import { detalleDeInsignia } from "@/components/insignias/catalogo";
import { Insignia } from "@/components/insignias/insignia";
import { esRecienGanada, type Vitrina as DatosVitrina } from "@/lib/grupo-social/vitrina";
import { haptic } from "@/lib/ui/haptic";

import styles from "./grupo.module.css";
import type { InsigniaElegida } from "./hoja-de-insignia";
import { useHojasDelGrupo } from "./hojas-del-grupo";

/**
 * MIS INSIGNIAS, en vidrio: los pines de esmalte (`<Insignia>`, 120 px) de lo
 * ganado (con cuántas veces, si se repiten), de lo que ya ha conseguido y el
 * cron de la noche aún no le ha dado («esta noche»), y de lo que le falta para
 * las próximas (bloqueadas, con el esmalte subiendo según su progreso). Es
 * suya: se ve consienta o no compartirlas con el grupo. El cálculo es
 * `lib/grupo-social/vitrina.ts`.
 *
 * Cada pin abre su hoja (`hoja-de-insignia.tsx`, montada fuera del cielo por
 * `hojas-del-grupo.tsx`).
 */

export function Vitrina({ vitrina, seriesFallo }: { vitrina: DatosVitrina; seriesFallo: boolean }) {
  const { ganadas, enCamino, proximas } = vitrina;
  const { insignia } = useHojasDelGrupo();

  function abrir(e: InsigniaElegida) {
    if (e.tipo === "ganada" && esRecienGanada(e.i)) haptic("success");
    insignia(e);
  }

  return (
    <section className={`vidrio concentrica ${styles.tarjeta}`} aria-labelledby="grupo-insignias">
      <h2 id="grupo-insignias" className="rotulo">
        Mis insignias
      </h2>

      {ganadas.length === 0 && enCamino.length === 0 ? (
        <p className={styles.textoSuave}>Aún no tienes ninguna. Cuatro semanas seguidas cumpliendo tu plan te dan la primera de constancia.</p>
      ) : (
        <ul className={styles.vitrina}>
          {enCamino.map((i) => (
            <li key={`c-${i.titulo}`}>
              <button
                type="button"
                className={`${styles.pieza} pulsable`}
                onClick={() => abrir({ tipo: "ganada", i, enCamino: true })}
                aria-label={`${i.titulo}, conseguida: se suma esta noche`}
              >
                <span aria-hidden>
                  <Insignia clave={i.clave} detalle={detalleDeInsignia(i.clave, i.periodo)} veces={i.veces} nombre={i.titulo} />
                </span>
                <span className={styles.piezaTitulo}>{i.titulo}</span>
                <span className={styles.piezaNueva}>Esta noche</span>
              </button>
            </li>
          ))}
          {ganadas.map((i) => (
            <li key={`g-${i.titulo}`}>
              <button
                type="button"
                className={`${styles.pieza} pulsable`}
                onClick={() => abrir({ tipo: "ganada", i, enCamino: false })}
                aria-label={i.veces > 1 ? `${i.titulo}, ${i.veces} veces` : i.titulo}
              >
                <span aria-hidden>
                  <Insignia clave={i.clave} detalle={detalleDeInsignia(i.clave, i.periodo)} veces={i.veces} nombre={i.titulo} />
                </span>
                <span className={styles.piezaTitulo}>{i.titulo}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {seriesFallo ? (
        <p className={`${styles.textoSuave} mt-3`} role="status">
          No se pudo calcular lo que te falta para las próximas. Recarga la página.
        </p>
      ) : proximas.length > 0 ? (
        <>
          <h3 className={`rotulo ${styles.rotuloSegundo}`}>Próximas</h3>
          <ul className={styles.vitrina}>
            {proximas.map((p) => (
              <li key={`p-${p.titulo}`}>
                <button
                  type="button"
                  className={`${styles.pieza} pulsable`}
                  onClick={() => abrir({ tipo: "proxima", p })}
                  aria-label={`${p.titulo}: ${p.progreso}`}
                >
                  <span aria-hidden>
                    <Insignia
                      clave={p.clave}
                      detalle={detalleDeInsignia(p.clave, p.periodo)}
                      estado="bloqueada"
                      progreso={p.fraccion}
                      nombre={p.titulo}
                    />
                  </span>
                  <span className={styles.piezaTitulo}>{p.titulo}</span>
                  <span className={styles.piezaDetalle}>{p.progreso}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

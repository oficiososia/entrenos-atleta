"use client";

import { ChevronRight } from "lucide-react";

import { detalleDeInsignia } from "@/components/insignias/catalogo";
import { Insignia } from "@/components/insignias/insignia";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";
import { esRecienGanada, proximasMasCerca, type ProximaInsignia, type Vitrina as DatosVitrina } from "@/lib/grupo-social/vitrina";
import { haptic } from "@/lib/ui/haptic";

import styles from "./grupo.module.css";
import type { InsigniaElegida } from "./hoja-de-insignia";
import { useHojasDelGrupo } from "./hojas-del-grupo";

/**
 * MIS INSIGNIAS, en vidrio (rehecha el 23-dic-2026: la vitrina entera hacía
 * la pantalla de unos 5.000 px):
 *
 *  · lo GANADO (y lo conseguido que el cron de la noche aún no ha dado,
 *    «esta noche») en UNA fila que se desliza: los pines de esmalte
 *    (`<Insignia>`, 120 px) con su nombre;
 *  · las PRÓXIMAS, como mucho las tres más cerca (`proximasMasCerca`, en `lib/grupo-social/vitrina.ts`), en filas
 *    compactas: el pin pequeño, el nombre y una barra fina con lo que falta;
 *    detrás, «Ver todas», que abre la lista entera en una hoja
 *    (`hoja-de-proximas.tsx`).
 *
 * Es suya: se ve consienta o no compartirlas con el grupo. El cálculo es
 * `lib/grupo-social/vitrina.ts`. Cada pin y cada fila abren su hoja
 * (`hoja-de-insignia.tsx`, montada fuera del cielo por `hojas-del-grupo.tsx`).
 */

/** Una próxima en fila: pin de 36, nombre y barra fina con lo que falta. */
export function FilaDeProxima({ p, onAbrir }: { p: ProximaInsignia; onAbrir: (p: ProximaInsignia) => void }) {
  const pct = Math.round(p.fraccion * 100);
  return (
    <li>
      <button type="button" className={`${styles.proxima} pulsable`} onClick={() => onAbrir(p)} aria-label={`${p.titulo}: ${p.progreso}`}>
        <span className={styles.proximaPin} aria-hidden>
          <Insignia clave={p.clave} detalle={detalleDeInsignia(p.clave, p.periodo)} tamano="36" estado="bloqueada" progreso={p.fraccion} nombre={p.titulo} />
        </span>
        <span className={styles.proximaCuerpo}>
          <span className={styles.proximaNombre}>{p.titulo}</span>
          <span className={styles.proximaBarra} aria-hidden>
            <span style={{ width: `${pct}%` }} />
          </span>
          <span className={styles.proximaFalta}>{p.progreso}</span>
        </span>
        <ChevronRight className={styles.proximaFlecha} aria-hidden />
      </button>
    </li>
  );
}

export function Vitrina({ vitrina, seriesFallo }: { vitrina: DatosVitrina; seriesFallo: boolean }) {
  const { ganadas, enCamino, proximas } = vitrina;
  const { insignia, proximas: verProximas } = useHojasDelGrupo();

  function abrir(e: InsigniaElegida) {
    if (e.tipo === "ganada" && esRecienGanada(e.i)) haptic("success");
    insignia(e);
  }
  const abrirProxima = (p: ProximaInsignia) => abrir({ tipo: "proxima", p });
  const cerca = proximasMasCerca(proximas);

  return (
    <section className={`vidrio concentrica ${styles.tarjeta}`} aria-labelledby="grupo-insignias">
      <h2 id="grupo-insignias" className="rotulo">
        Mis insignias
      </h2>

      {ganadas.length === 0 && enCamino.length === 0 ? (
        <p className={styles.textoSuave}>Aún no tienes ninguna. Cuatro semanas seguidas cumpliendo tu plan te dan la primera de constancia.</p>
      ) : (
        <DesplazableHorizontal
          etiqueta="Mis insignias"
          anteriores="Ver insignias anteriores"
          siguientes="Ver más insignias"
          className={styles.filaDeInsignias}
          clasePista={styles.vitrina}
        >
          {enCamino.map((i) => (
            <button
              key={`c-${i.titulo}`}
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
          ))}
          {ganadas.map((i) => (
            <button
              key={`g-${i.titulo}`}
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
          ))}
        </DesplazableHorizontal>
      )}

      {seriesFallo ? (
        <p className={`${styles.textoSuave} mt-3`} role="status">
          No se pudo calcular lo que te falta para las próximas. Recarga la página.
        </p>
      ) : cerca.length > 0 ? (
        <>
          <h3 className={`rotulo ${styles.rotuloSegundo}`}>Próximas</h3>
          <ul className={styles.proximas}>
            {cerca.map((p) => (
              <FilaDeProxima key={`p-${p.titulo}`} p={p} onAbrir={abrirProxima} />
            ))}
            {proximas.length > cerca.length ? (
              <li>
                <button type="button" className={`${styles.verTodas} pulsable`} onClick={() => verProximas(proximas)}>
                  <span>Ver todas</span>
                  <span className={styles.verTodasCuenta}>{proximas.length}</span>
                  <ChevronRight className={styles.proximaFlecha} aria-hidden />
                </button>
              </li>
            ) : null}
          </ul>
        </>
      ) : null}
    </section>
  );
}

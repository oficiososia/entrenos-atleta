import type { CSSProperties } from "react";

import { EsqueletoDeAnillos } from "@/components/grupo/anillos-del-mes";
import { CabeceraDelGrupo } from "@/components/grupo/cabecera-del-grupo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";

import styles from "@/components/grupo/pulso.module.css";

/**
 * Esqueleto de `/grupo` mientras llegan las RPC, con la FORMA FINAL de cada
 * bloque de «Pulso»: el título grande, el segmentado, la fila «Hoy» de caras,
 * la tarjeta Noche de los anillos, el fijado y dos tarjetas del feed. Al
 * llegar la página, `<Pantalla>` funde el uno en la otra. Sin botones ni
 * segmentado de verdad: aún no se sabe si tiene grupo (sin él, redirige).
 */
export default function GrupoLoading() {
  return (
    <Pantalla>
      <Page>
        <div className={styles.pantalla} aria-busy="true" aria-label="Cargando tu grupo">
          <CabeceraDelGrupo nombre={<span className={`esqueleto ${styles.hueso} inline-block h-4 w-32 align-middle`} />} conBotones={false} />
          <div className={`esqueleto ${styles.hueso} ${styles.selector} h-[60px]`} />

          <div className={styles.bloque}>
            <div className={`esqueleto ${styles.hueso} h-8 w-20`} />
            <div className={styles.filaHoy}>
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex w-[72px] flex-none flex-col items-center gap-3">
                  <div className={`esqueleto ${styles.huesoCirculo} size-16`} style={{ "--brillo-retraso": `${i * 80}ms` } as CSSProperties} />
                  <div className={`esqueleto ${styles.hueso} h-4 w-12`} />
                </div>
              ))}
            </div>
          </div>

          <EsqueletoDeAnillos />

          <div className={`esqueleto ${styles.huesoTarjeta} h-28`} />

          <div className={styles.bloque}>
            <div className={`esqueleto ${styles.hueso} h-6 w-48`} />
            {[0, 1].map((i) => (
              <div key={i} className={`${styles.huesoTarjeta} flex flex-col gap-3 p-4`}>
                <div className="flex items-center gap-3">
                  <div className={`esqueleto ${styles.huesoCirculo} size-10`} />
                  <div className="flex flex-col gap-1.5">
                    <div className={`esqueleto ${styles.hueso} h-4 w-28`} />
                    <div className={`esqueleto ${styles.hueso} h-3 w-36`} />
                  </div>
                </div>
                <div className={`esqueleto ${styles.hueso} h-6 w-3/4`} />
                <div className="grid grid-cols-3 gap-2">
                  <div className={`esqueleto ${styles.hueso} h-10`} />
                  <div className={`esqueleto ${styles.hueso} h-10`} />
                  <div className={`esqueleto ${styles.hueso} h-10`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </Page>
    </Pantalla>
  );
}

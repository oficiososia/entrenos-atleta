import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";

import styles from "@/components/grupo-social/grupo.module.css";

/**
 * Esqueleto de `/grupo` mientras llegan las RPC: la misma columna y las mismas
 * cajas que la pantalla real (cabecera, tablón, meta, carrusel, feed), con el
 * brillo común `.esqueleto` de `app/globals.css`. Sin el selector Grupo ·
 * Entrenador: aún no se sabe si tiene grupo (sin grupo, la página redirige al
 * chat).
 */
export default function GrupoLoading() {
  return (
    <Pantalla>
      <Page>
        <div className={styles.columna} aria-busy="true" aria-label="Cargando tu grupo">
          <div className={styles.cabecera}>
            <div className="flex flex-col gap-2">
              <div className="esqueleto h-8 w-44 rounded-lg" />
              <div className="esqueleto h-4 w-64 rounded" />
            </div>
          </div>
          <div className={cn("esqueleto h-28", styles.tarjeta)} />
          <div className={cn("esqueleto h-20", styles.tarjeta)} />
          <div className={styles.carrusel}>
            <div className={cn("esqueleto h-48", styles.tarjeta)} />
            <div className={cn("esqueleto h-48", styles.tarjeta)} />
          </div>
          <div className={cn("esqueleto h-32", styles.tarjeta)} />
          <div className={cn("esqueleto h-32", styles.tarjeta)} />
        </div>
      </Page>
    </Pantalla>
  );
}

import { CabeceraDelGrupo } from "@/components/grupo-social/cabecera";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import { cn } from "@/lib/utils";

import styles from "@/components/grupo-social/grupo.module.css";

/**
 * Esqueleto de `/grupo` mientras llegan las RPC: el mismo cielo, la misma
 * cabecera («Tu grupo», con el nombre aún por llegar) y las mismas tarjetas de
 * vidrio que la pantalla real (anuncios, meta, carrusel, feed, insignias), con
 * el brillo común `.esqueleto` de `app/globals.css`. Sin el selector Grupo ·
 * Entrenador: aún no se sabe si tiene grupo (sin grupo, la página redirige al
 * chat).
 */
export default function GrupoLoading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={styles.columna} aria-busy="true" aria-label="Cargando tu grupo">
            <CabeceraDelGrupo nombre={<span className="esqueleto inline-block h-4 w-40 rounded align-middle" />} />
            <div className={cn("vidrio esqueleto h-40")} />
            <div className={cn("vidrio esqueleto h-32")} />
            <div className={styles.carrusel}>
              <div className="vidrio esqueleto h-48" />
              <div className="vidrio esqueleto h-48" />
            </div>
            <div className="vidrio esqueleto h-64" />
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

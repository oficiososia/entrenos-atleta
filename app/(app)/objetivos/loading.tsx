import { Page } from "@/components/layout/layouts";
import { Cielo } from "@/components/layout/cielo";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";

import s from "./objetivos.module.css";

/**
 * Esqueleto de `/objetivos`: el MISMO arriba que la página (el cielo y el
 * título, con las clases de `objetivos.module.css`) y la silueta del hero y de
 * la lista, en sus mismas cajas, para que nada salte al llegar los datos.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.pantalla}>
            <header className={`cabecera-marca ${s.cabecera}`}>
              <VolverAAjustes />
              <h1 className={s.titulo}>Objetivos</h1>
            </header>
            <Skeleton className="h-[210px] w-full rounded-[var(--radius-tarjeta)] md:h-[170px]" />
            <div className={s.columnas}>
              <div className={s.columna}>
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-40 w-full rounded-[var(--radius-tarjeta)]" />
              </div>
              <Skeleton className="h-11 w-40 rounded-lg" />
            </div>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

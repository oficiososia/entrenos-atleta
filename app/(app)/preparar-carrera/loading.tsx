import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de `/preparar-carrera`: el mismo arriba y la silueta de las listas, para que nada salte. */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.pantalla}>
            <header className={`cabecera-marca ${s.cabecera}`}>
              <h1 className={s.titulo}>Preparar carrera</h1>
            </header>
            <div className={s.columnas}>
              <Skeleton className="h-40 w-full rounded-[var(--radius-tarjeta)]" />
              <Skeleton className="h-72 w-full rounded-[var(--radius-tarjeta)]" />
            </div>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

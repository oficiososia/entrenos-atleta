import { Page } from "@/components/layout/layouts";
import { Skeleton } from "@/components/ui/skeleton";
import { Pantalla } from "@/components/layout/transiciones";
import s from "@/components/analitica/analitica.module.css";
import { Cielo } from "@/components/layout/cielo";
import { TituloDeAnalitica } from "@/components/analitica/titulo";

/**
 * Silueta de /analitica.
 *
 * Va envuelta en `<Page>` por el mismo motivo por el que la página lo usa: si
 * el esqueleto y la página no comparten la MISMA medida, al resolverse la
 * carga el contenido salta (la auditoría lo encontró en el esqueleto global:
 * 96px de brinco). Por eso tampoco repite el cielo ni el título: pinta el
 * mismo `<Cielo>` y el mismo `<TituloDeAnalitica>` que la página, y la rejilla es la suya
 * (`s.rejilla`): una columna, dos de 1280 para arriba.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.rejilla}>
            <div className={s.ancha}>
              <TituloDeAnalitica />
            </div>
            <Skeleton className="rounded-[var(--radius-tarjeta)] h-[350px] w-full sm:h-[358px]" />
            <Skeleton className="rounded-[var(--radius-tarjeta)] h-[202px] w-full sm:h-[210px]" />
            <Skeleton className={`rounded-[var(--radius-tarjeta)] ${s.ancha} h-64 w-full`} />
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

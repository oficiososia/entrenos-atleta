import { Page } from "@/components/layout/layouts";
import { Pantalla } from "@/components/layout/transiciones";
import s from "@/components/analitica/analitica.module.css";
import { Cielo } from "@/components/layout/cielo";
import { TituloDeAnalitica } from "@/components/analitica/titulo";
import { CifrasDeCargaEsqueleto } from "@/components/analitica/cifras-de-carga";
import { esqueletoDeCarga, esqueletoDeTotales, esqueletoDeZonas } from "@/components/analitica/esqueletos";

/**
 * Silueta de /analitica.
 *
 * Va envuelta en `<Page>` por el mismo motivo por el que la página lo usa: si
 * el esqueleto y la página no comparten la MISMA medida, al resolverse la
 * carga el contenido salta. Por eso tampoco repite el cielo ni el título:
 * pinta el mismo `<Cielo>` y el mismo `<TituloDeAnalitica>` que la página, y
 * la rejilla es la suya (`s.rejilla`).
 *
 * Transiciones (23-dic-2026): la cabecera lleva ya sus tres baldosas (CTL ·
 * ATL · TSB) con el hueco de la cifra, y debajo van las MISMAS siluetas, en
 * el MISMO orden, que los `<Revelado>` de la página (`esqueletos.tsx`). Antes
 * la cabecera crecía ~190 px al llegar las cifras y las cajas cambiaban de
 * orden al pasar de este esqueleto al de la página.
 */
export default function Loading() {
  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={s.rejilla}>
            <div className={s.ancha}>
              <TituloDeAnalitica>
                <CifrasDeCargaEsqueleto />
              </TituloDeAnalitica>
            </div>
            {esqueletoDeCarga}
            {esqueletoDeTotales}
            {esqueletoDeZonas}
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

import s from "@/components/analitica/analitica.module.css";

/**
 * Las siluetas de Analítica, en UN sitio (transiciones, 23-dic-2026): las usan
 * el `loading.tsx` (al entrar) y los `<Revelado>` de `page.tsx` (mientras llega
 * cada tarjeta). Antes eran dos listas distintas —el `loading.tsx` pintaba
 * 350 · 202 · 256 y la página 256 · 350 · 300—: al pasar de una a otra las
 * cajas cambiaban de orden y de alto, y al llegar las tarjetas volvían a saltar.
 *
 * Altos medidos en el build con datos (375 y 430 px, 23-dic-2026):
 *  · «Tu carga» (la PMC con su leyenda): 340.
 *  · «Totales por disciplina» (rótulo, selector y tres disciplinas): 358.
 *  · «Tiempo en zonas» con la barra y su leyenda: 242 a 375 y 222 de 400 para
 *    arriba (la leyenda cabe en menos líneas). Sin actividades en el rango es
 *    más baja, pero eso ya cae fuera de la primera pantalla.
 */
const TARJETA = "rounded-[var(--radius-tarjeta)] w-full";

export const esqueletoDeCarga = <Skeleton aria-hidden className={`${TARJETA} ${s.ancha} h-[340px]`} />;
export const esqueletoDeTotales = <Skeleton aria-hidden className={`${TARJETA} h-[358px]`} />;
export const esqueletoDeZonas = <Skeleton aria-hidden className={`${TARJETA} h-[242px] min-[400px]:h-[222px]`} />;
/** Las curvas de picos y la potencia de carrera: bajo la primera pantalla. */
export const esqueletoDeGrafica = <Skeleton aria-hidden className={`${TARJETA} ${s.ancha} h-64`} />;

/**
 * «Tus mejores marcas» (las curvas de picos) sin datos: la MISMA tarjeta que
 * `PicosDelAtleta` —el rótulo de verdad, tres marcas de 56 px con su disco,
 * el selector de periodo y una curva de 280 px con su leyenda y su eje—. Desde
 * el 23-dic las curvas guardadas salen en cuanto se leen (`after()` las pone al
 * día), así que lo normal es que llegue esta tarjeta; «Calculando…» (la primera
 * vez) y el aviso con «Reintentar» son una línea y solo salen sin nada guardado.
 */
export const esqueletoDePicos = (
  <section aria-hidden className={`vidrio relleno-tarjeta ${s.ancha}`}>
    <h2 className="rotulo">Tus mejores marcas</h2>
    <ul className={s.marcas}>
      {[0, 1, 2].map((i) => (
        <li key={i} className={s.marca}>
          <Skeleton className="size-9 rounded-[var(--radio-control)]" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-5 w-14" />
        </li>
      ))}
    </ul>
    <Skeleton className="mt-5 mb-4 h-11 w-full rounded-full lg:max-w-md" />
    <Skeleton className="mb-2 h-5 w-40" />
    <Skeleton className="mb-2 h-4 w-48" />
    <Skeleton className="h-[300px] w-full rounded-[var(--radio-control)]" />
  </section>
);

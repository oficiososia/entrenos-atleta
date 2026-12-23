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

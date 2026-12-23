"use client";

import type { PuntoDeLaForma } from "./forma";
import { TarjetaDeForma } from "./tarjeta-de-forma";

/**
 * «Tu forma» del Calendario: la ENVOLTURA por la que entra la gráfica de la
 * forma. La gráfica COMPARTIDA es la de `components/forma/` (la estrena «Hoy»,
 * rama `claude/hoy-nuevo-9cad11`); mientras esa rama no esté en esta, la
 * agenda pinta su tarjeta provisional (`tarjeta-de-forma.tsx`).
 *
 * Al integrar, solo cambia este fichero (y se borran `tarjeta-de-forma.tsx`,
 * `forma.ts` y sus clases `forma*` de `agenda.module.css`):
 *
 *   import { TarjetaDeForma } from "@/components/forma/tarjeta-de-forma";
 *   const hasta = serie.filter((p) => p.f <= dia).map((p) => ({ date: p.f, ctl: p.ctl, atl: p.atl, tsb: p.tsb }));
 *   return <TarjetaDeForma serie={hasta} titulo="Tu forma" subtitulo={…«6 semanas hasta el 26 dic»…} />;
 *
 * Quien la llama no cambia: le da el PMC del rango (`null` = no se pudo leer),
 * el día elegido y hoy.
 */
export function FormaDelDia({
  serie,
  dia,
  hoy,
}: {
  serie: readonly PuntoDeLaForma[] | null;
  dia: string;
  hoy: string;
}) {
  return <TarjetaDeForma serie={serie} dia={dia} hoy={hoy} />;
}

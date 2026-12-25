/**
 * tema.ts — ¿EL MAPA VA EN OSCURO? PURO. Lo decide `components/mapa/mapa-base.tsx`
 * para TODOS los mapas de la app (25-dic-2026): hasta entonces el dibujo era
 * siempre claro, y en el tema oscuro deslumbraba («Dónde entrenar», «Mis
 * rutas», la ficha de la actividad).
 *
 * El mapa sigue al tema de DONDE ESTÁ:
 *
 *  1. Si su caja tiene un esquema de color fijado, ese. Es por donde llega el
 *     conmutador de la app: `<html data-theme="dark|light">` fija
 *     `color-scheme` en `:root` (`app/globals.css`) y se hereda. Y es también
 *     por donde un trozo de pantalla dice que es SIEMPRE claro (el papel del
 *     plan de carrera, `enlace-personal.module.css`): su mapa no se oscurece
 *     aunque la app esté en oscuro.
 *  2. Si no hay un esquema fijado (la página dice `normal` o «los dos»), manda
 *     `data-theme` de `<html>` si está, y si no el sistema
 *     (`prefers-color-scheme`).
 *
 * Así el mapa nunca lleva un tema distinto del de la página que lo rodea.
 */

/** Lo que se mira para decidirlo; lo lee `MapaBase` del documento. */
export interface TemaDondeEstaElMapa {
  /** `color-scheme` calculado en la caja del mapa: «light», «dark», «light dark», «normal»… */
  esquema: string;
  /** `data-theme` de `<html>`, o `null` si no lo lleva. */
  atributo: string | null;
  /** `prefers-color-scheme: dark`. */
  sistemaOscuro: boolean;
}

export function mapaEnOscuro({ esquema, atributo, sistemaOscuro }: TemaDondeEstaElMapa): boolean {
  const fijado = esquema.trim().toLowerCase();
  if (fijado === "dark") return true;
  if (fijado === "light") return false;
  if (atributo === "dark") return true;
  if (atributo === "light") return false;
  return sistemaOscuro;
}

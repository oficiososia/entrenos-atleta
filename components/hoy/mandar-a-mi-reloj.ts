/**
 * Qué se le ofrece mandar al reloj desde «Hoy». PURO; lo prueba
 * `mandar-a-mi-reloj.test.ts` y lo pinta `mandar-a-mi-reloj-hoy.tsx`.
 *
 * Hasta el 25-oct «Hoy» tenía DOS botones «Mandar a mi reloj» idénticos —uno
 * bajo el entreno del día y otro bajo la lista de la semana— que solo se
 * distinguían por su `aria-label`. A la vista eran el mismo botón dos veces.
 * Ahora hay una entrada, y estas son las dos cosas que ofrece; las mismas
 * condiciones que tenían aquellos dos botones, sin tocar una:
 *
 *   · el DÍA en foco, si ese día hay entreno y no ha pasado;
 *   · lo que QUEDA de la semana de la tira (de hoy al domingo), si queda algo:
 *     lo pasado no tiene nada que hacer en el reloj.
 *
 * El domingo «lo que queda de semana» es hoy y nada más: si el día en foco
 * también es hoy, las dos opciones mandarían lo mismo y se deja una.
 */

import type { HoyView } from "./types";

export interface OpcionMandar {
  id: "dia" | "semana";
  /** `YYYY-MM-DD`, los dos incluidos. */
  desde: string;
  hasta: string;
  titulo: string;
  detalle: string;
}

const DIA_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** 0 = domingo. Sin `lib/athlete/agenda` a propósito: es `server-only` y esto lo usa el cliente. */
function diaDeLaSemana(iso: string): number {
  return new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay();
}

export function opcionesParaMandar(
  view: Pick<HoyView, "days" | "hero" | "rest" | "focusIso" | "focusIsToday">,
): OpcionMandar[] {
  if (view.days.length === 0) return [];
  const hoy = view.days.find((d) => d.isToday)?.iso ?? view.focusIso;
  const domingo = view.days[view.days.length - 1].iso;
  const opciones: OpcionMandar[] = [];

  if (view.hero && view.focusIso >= hoy) {
    opciones.push({
      id: "dia",
      desde: view.focusIso,
      hasta: view.focusIso,
      titulo: view.focusIsToday ? "El entreno de hoy" : `El entreno del ${DIA_SEMANA[diaDeLaSemana(view.focusIso)]}`,
      detalle: view.hero.title,
    });
  }

  const quedan =
    view.rest.filter((i) => i.iso >= hoy).length + (view.hero && view.focusIso >= hoy ? 1 : 0);
  if (quedan > 0) {
    const igualQueElDia = opciones.some((o) => o.desde === hoy && o.hasta === domingo);
    if (!igualQueElDia) {
      opciones.push({
        id: "semana",
        desde: hoy,
        hasta: domingo,
        titulo: hoy === domingo ? "El entreno de hoy" : "Lo que queda de semana",
        detalle: `${quedan} ${quedan === 1 ? "entreno" : "entrenos"} · ${hoy === domingo ? "hoy" : "de hoy al domingo"}`,
      });
    }
  }

  return opciones;
}

/**
 * El PERFIL DE ZONAS de la tarjeta de sesión (handoff de Nexo, «Tarjeta de
 * sesión» punto 4): una fila de barras, una por tramo, con el ancho
 * proporcional a lo que dura el tramo, el color de su zona y una altura que
 * sube con la intensidad. PURO; lo prueba `perfil-de-zonas.test.ts` y lo pinta
 * `perfil-de-zonas-vista.tsx`.
 *
 * NO recorre la estructura por su cuenta: los tramos salen de
 * `flattenStructure` (`lib/workouts/profile.ts`), el mismo aplanado que dibuja
 * `WorkoutProfile` en el calendario y el detalle del día. Así el perfil de Hoy
 * y el de las demás pantallas no pueden contar dos sesiones distintas. Lo que
 * se hereda de allí, tal cual:
 *  · el PESO de cada tramo es `duration_s ?? distance_m`: una natación
 *    prescrita en metros se dibuja por metros (no hay tiempo que medir);
 *  · los `repeat` se expanden rep a rep, y un `send_off` deja su descanso
 *    implícito detrás de cada rep;
 *  · una rampa pesa lo que dure (30 fijos si no trae ni duración ni
 *    distancia) y se pinta con la zona a la que llega.
 *
 * Lo que se añade aquí es solo lo que es de ESTE dibujo:
 *  · la altura del handoff (Z1 28 % · Z2 46 % · Z4 100 %, el resto
 *    interpolado; de Z4 para arriba satura y separa el color);
 *  · un descanso SIN zona («r=10"») es una barra neutra y baja; uno CON zona
 *    («R=100Z1», nadar suave entre series) se pinta como esa zona, porque se
 *    está nadando;
 *  · fuera los separadores entre reps (el `gap` de 2 px ya separa) y se funden
 *    los tramos contiguos iguales, para que 20×50 no sean 60 rayas de 1 px.
 */

import { flattenStructure } from "@/lib/workouts/profile";
import { zoneColor } from "@/lib/design/tokens";
import type { WorkoutStructure } from "@/lib/workouts/structure";

export interface BarraDePerfil {
  /** 1..8, o `null` si es un descanso sin zona. */
  zona: number | null;
  /** Peso relativo (segundos o metros, lo que traiga el tramo). */
  peso: number;
  /** Alto relativo, 0..1. */
  alto: number;
  /** `var(--zone-zN)` o el neutro del sistema. */
  color: string;
}

/** Alto por zona, del handoff. Z3 es el punto medio entre Z2 y Z4. */
const ALTO_POR_ZONA: Record<number, number> = {
  1: 0.28,
  2: 0.46,
  3: 0.73,
  4: 1,
  5: 1,
  6: 1,
  7: 1,
  8: 1,
};

/** Un descanso sin zona: por debajo de Z1, que ya es moverse. */
export const ALTO_DESCANSO = 0.14;

function numeroDeZona(zone: string | null): number | null {
  if (!zone) return null;
  const n = parseInt(zone.replace(/[^0-9]/g, ""), 10);
  return Number.isFinite(n) && ALTO_POR_ZONA[n] != null ? n : null;
}

export function barrasDelPerfil(structure: WorkoutStructure | null | undefined): BarraDePerfil[] {
  const out: BarraDePerfil[] = [];
  for (const b of flattenStructure(structure)) {
    if (b.kind === "spacer" || b.weight <= 0) continue;
    const zona = numeroDeZona(b.zone);
    // Un intervalo sin zona legible se dibuja como Z1 (lo mismo que hace
    // `zoneColor`); un descanso sin zona es descanso.
    const esDescanso = b.kind === "rest" && zona == null;
    const z = esDescanso ? null : (zona ?? 1);
    const barra: BarraDePerfil = {
      zona: z,
      peso: b.weight,
      alto: z == null ? ALTO_DESCANSO : ALTO_POR_ZONA[z],
      color: z == null ? "var(--color-border)" : zoneColor(`Z${z}`),
    };
    const previa = out[out.length - 1];
    if (previa && previa.zona === barra.zona) previa.peso += barra.peso;
    else out.push(barra);
  }
  return out;
}

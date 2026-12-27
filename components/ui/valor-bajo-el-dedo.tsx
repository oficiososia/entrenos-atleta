import type { CSSProperties } from "react";

import { ladoDelValor } from "@/lib/ui/lupa";

/*
 * LO QUE LA LUPA AGRANDA EN UNA GRÁFICA (27-dic-2026): el punto bajo el dedo y,
 * a su lado, su valor. El elemento que se toca lleva `data-lupa` mientras dura
 * (`usar-lupa.ts`): `in-data-lupa:`. Solo `scale`, `translate` y `opacity`.
 *
 * Con utilidades y no en un CSS module A PROPÓSITO: lo usan el detalle de la
 * actividad, Analítica y la forma, y un module compartido por las tres hacía
 * que Turbopack las juntara en un solo trozo de CSS y cada una bajara el de las
 * otras (+7 kB en la ficha del día, medido).
 */

/** La clase del punto que crece bajo el dedo: con el muelle, y vuelve al soltar. */
export const PUNTO_CON_LUPA =
  "transition-[scale] duration-[var(--dur-slow)] ease-[var(--ease-spring)] motion-safe:in-data-lupa:scale-[1.7]";

/**
 * A la altura del punto y a 38 px del dedo: a un lado no lo tapa la yema. A la
 * izquierda si cabe (la mano entra por la derecha); si no, cruza al otro lado
 * con el mismo `translate`. Opaco: se lee encima de cualquier línea.
 */
const VALOR = [
  "pointer-events-none absolute top-[clamp(12px,var(--y),calc(100%-12px))] left-[var(--x)] z-[2] grid w-max gap-px rounded-lg px-2 py-[3px]",
  "bg-[var(--color-surface)] shadow-[0_0_0_0.5px_var(--color-border),0_4px_14px_-4px_rgb(0_0_0/0.28)]",
  "text-[15px] leading-5 font-semibold whitespace-nowrap text-[color:var(--color-fg)] tabular-nums [font-family:var(--font-cifras)]",
  "[translate:calc(-100%-38px)_-50%] data-[lado=derecha]:[translate:38px_-50%]",
  "opacity-0 in-data-lupa:opacity-100",
  "transition-[opacity,translate] duration-[var(--dur-base)] ease-[var(--ease-ios)] motion-reduce:transition-[opacity]",
].join(" ");

/**
 * El valor junto al punto que se está tocando. Solo se ve con la lupa puesta
 * y es para la vista: el lector ya oye el `aria-valuetext` del deslizador, y
 * arriba está la lectura entera. `x` e `y`, de 0 a 1.
 */
export function ValorBajoElDedo({ x, y, filas }: { x: number; y: number; filas: readonly { texto: string; color?: string; rayas?: boolean }[] }) {
  return (
    <span className={VALOR} data-lado={ladoDelValor(x)} style={{ "--x": `${x * 100}%`, "--y": `${y * 100}%` } as CSSProperties} aria-hidden>
      {filas.map((f, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {/* La raya de su serie, la misma de la leyenda. */}
          {f.color ? <i className="w-2.5" style={{ borderTop: `${f.rayas ? "2px dashed" : "2.5px solid"} ${f.color}` }} /> : null}
          {f.texto}
        </span>
      ))}
    </span>
  );
}

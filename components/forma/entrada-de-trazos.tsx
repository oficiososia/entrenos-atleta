"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { animarEntrada } from "./entrada";

const sinSuscripcion = () => () => {};

/**
 * Envuelve los trazos de una gráfica (`<g>` dentro de un SVG, `<div>` fuera)
 * y les pone la entrada animada de `entrada.ts`: a los que llevan
 * `data-entrada`. No oculta nada por su cuenta: sin JavaScript, o si la
 * entrada no arranca, lo de dentro se ve entero.
 *
 * Solo anima lo que React MONTA en el navegador (al cambiar de pestaña o
 * entrar en un detalle): el efecto corre antes del primer pintado y la línea
 * empieza a dibujarse sin haberse visto. Lo que llega en el HTML del servidor
 * ya está pintado cuando React lo hidrata, así que ahí se queda como está.
 */
export function EntradaDeTrazos({
  como = "g",
  className,
  children,
  ...resto
}: {
  como?: "g" | "div";
  className?: string;
  children: ReactNode;
  "aria-hidden"?: boolean;
}) {
  const raiz = useRef<Element | null>(null);
  // `false` mientras se hidrata el HTML del servidor; `true` si se monta ya en el navegador.
  const enElNavegador = useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );
  const [montadaEnElNavegador] = useState(enElNavegador);

  useLayoutEffect(() => {
    if (!montadaEnElNavegador || !raiz.current) return;
    return animarEntrada(raiz.current);
  }, [montadaEnElNavegador]);

  const guardar = (el: Element | null) => {
    raiz.current = el;
  };
  return como === "div" ? (
    <div ref={guardar} className={className} {...resto}>
      {children}
    </div>
  ) : (
    <g ref={guardar} className={className} {...resto}>
      {children}
    </g>
  );
}

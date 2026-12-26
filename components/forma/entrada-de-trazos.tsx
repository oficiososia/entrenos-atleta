"use client";

import {
  createElement,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
} from "react";

import { animarEntrada, type OpcionesDeEntrada } from "./entrada";

const sinSuscripcion = () => () => {};

/**
 * La entrada animada de `entrada.ts`, para el elemento que reciba el `ref`
 * que devuelve. No oculta nada por su cuenta: sin JavaScript, o si la entrada
 * no arranca, lo de dentro se ve entero.
 *
 * Arranca en dos casos, y solo con `activa`:
 *  · cuando React MONTA el elemento en el navegador (al cambiar de pestaña,
 *    abrir una hoja, pasar de semana): el efecto corre antes del primer
 *    pintado y la entrada empieza sin que nada se haya visto. Lo que llega en
 *    el HTML del servidor ya está pintado cuando React lo hidrata, así que
 *    ahí se queda como está;
 *  · cuando `activa` pasa a cierta después de montado (un sello que se
 *    estampa al descubrir que el hito es nuevo en este dispositivo, una hoja
 *    que se abre).
 *
 * `opciones` es para quien no es una gráfica (la columna de una pantalla, una
 * hoja): otro atributo y su propio tiempo. Tiene que ser una constante del
 * módulo, no un objeto nuevo en cada pintado.
 */
export function useEntradaDeTrazos(activa = true, opciones?: OpcionesDeEntrada): (el: Element | null) => void {
  const raiz = useRef<Element | null>(null);
  // `false` mientras se hidrata el HTML del servidor; `true` si se monta ya en el navegador.
  const enElNavegador = useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );
  const [montadaEnElNavegador] = useState(enElNavegador);
  const antes = useRef(activa);

  useLayoutEffect(() => {
    const cambio = antes.current !== activa;
    antes.current = activa;
    if (!activa || !raiz.current) return;
    if (!montadaEnElNavegador && !cambio) return;
    return animarEntrada(raiz.current, undefined, opciones);
  }, [activa, montadaEnElNavegador, opciones]);

  return useCallback((el: Element | null) => {
    raiz.current = el;
  }, []);
}

/**
 * Lo mismo en forma de elemento: envuelve los trazos de una gráfica (`<g>`
 * dentro de un SVG) o hace de la caja que entra (`<div>`, `<span>`, `<li>`).
 * El resto de atributos pasan tal cual.
 */
export function EntradaDeTrazos({
  como = "g",
  activa = true,
  children,
  ...resto
}: {
  como?: "g" | "div" | "span" | "li";
  /** `false`: esta vez no hay entrada (la fila que ya estaba, la cifra que no ha cambiado por un toque). */
  activa?: boolean;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "children">) {
  const ref = useEntradaDeTrazos(activa);
  return createElement(como, { ...resto, ref }, children);
}

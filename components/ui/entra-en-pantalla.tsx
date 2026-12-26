"use client";

/**
 * LA ENTRADA DE UNA GRÁFICA, una sola vez (fase 4B del movimiento).
 *
 * LA REGLA (25-dic-2026): EL DATO SE DIBUJA POR DEFECTO. Aquí nada se
 * esconde a la espera de entrar. Hasta ese día la gráfica nacía con opacidad 0
 * (`data-entrada="espera"`) y la cifra en «0» hasta que un
 * `IntersectionObserver` avisaba; en un navegador que no pinta cuadros ese
 * aviso no llega y se quedaban así (el fallo de la Analítica del 23-dic,
 * `components/forma/entrada.ts`). Ahora la entrada es un añadido: se pone
 * encima cuando arranca, y solo arranca si va a correr.
 *
 * `useEntraEnPantalla` da la clase que lleva el contenedor de la gráfica (su
 * `ref`) y decide su entrada (`decidirAlMontar`):
 *  · la monta el cliente y está a la vista: entra YA, antes del primer pintado;
 *  · está fuera de la pantalla: sigue dibujada y entra cuando ASOMA (un único
 *    `IntersectionObserver` para toda la app);
 *  · el servidor ya la pintó a la vista, o se pide movimiento reducido: no entra.
 * Entrar es poner `data-entrada="entra"`: las piezas marcadas con `ENTRA`
 * (`lib/ui/entrada-en-pantalla.ts`) se animan (las barras crecen desde abajo,
 * las líneas se dibujan y las áreas aparecen, `graficas.module.css`). Solo si
 * el reloj de las animaciones va al día (el navegador está pintando) y ninguna
 * nace en pausa. A los 600 ms un temporizador quita el atributo, y a los
 * 400 ms un vigía lo quita antes si las animaciones no avanzan: sin el
 * atributo la gráfica está entera, que es su estado por defecto. Cambiar de
 * medida, de periodo o de datos NO repite la entrada.
 *
 * El atributo lo pone el propio hook en el DOM, no React: así no hay ni un
 * render de más y el HTML del servidor sale tal cual, pintado.
 *
 * `EntradaDeGrafica` es lo mismo en forma de `<div>`, para las gráficas que son
 * componentes de servidor (`mmp-curve-chart.tsx`, `zone-bars.tsx`…).
 *
 * `observarEntrada` es la pieza de bajo nivel; también la usa `CifraAnimada`
 * (`components/ui/cifra-animada.tsx`) para contar la primera vez que se ve.
 */
import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";

import { RELOJ_AL_DIA_MS, VIGIA_MS } from "@/components/forma/entrada";
import { cn } from "@/lib/utils";
import { decidirAlMontar, DURACION_DE_ENTRADA_MS, rectanguloVisible, relojAlDia } from "@/lib/ui/entrada-en-pantalla";

import styles from "./graficas.module.css";

/* ───────────────────────────────────────── Un observador para toda la app */

const avisos = new Map<Element, () => void>();
let observador: IntersectionObserver | null = null;

function vigilar(el: Element, alEntrar: () => void): () => void {
  if (!observador) {
    // Avisa en cuanto ASOMA (el primer píxel): lo que se vigila está dibujado,
    // así que la entrada tiene que arrancar antes de que se haya visto.
    observador = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        const aviso = avisos.get(e.target);
        avisos.delete(e.target);
        observador?.unobserve(e.target);
        aviso?.();
      }
    });
  }
  avisos.set(el, alEntrar);
  observador.observe(el);
  return () => {
    avisos.delete(el);
    observador?.unobserve(el);
  };
}

/** Las gráficas con clave que ya entraron (se vuelven a montar sin repetir). */
const yaEntraron = new Set<string>();

function reducirMovimiento(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** ¿El navegador está pintando? Si no, una animación se quedaría en su primer fotograma. */
function vaACorrer(): boolean {
  return relojAlDia(performance.now(), document.timeline?.currentTime as number | null | undefined, RELOJ_AL_DIA_MS);
}

/** Las animaciones de la entrada de `el`: las de sus piezas `[data-entra]`. */
function animacionesDeEntrada(el: Element): Animation[] {
  if (typeof el.getAnimations !== "function") return [];
  return el.getAnimations({ subtree: true }).filter((a) => {
    const pieza = (a.effect as KeyframeEffect | null)?.target;
    return pieza instanceof Element && pieza.hasAttribute("data-entra");
  });
}

/**
 * La entrada de `el`, cuando toque (ver `decidirAlMontar`). `alEntrar` se
 * llama al arrancar: YA si está a la vista, o cuando asome si está fuera de la
 * pantalla, y solo si la animación va a correr (`vaACorrer`). `alEsperar`
 * avisa de que se queda vigilando; quien la use NO debe esconder nada con
 * ella: mientras espera, lo suyo está dibujado. Si no hay entrada no se llama
 * a ninguno. Devuelve con qué dejar de vigilar.
 */
export function observarEntrada(
  el: Element,
  {
    nacioHidratando,
    clave,
    alEsperar,
    alEntrar,
  }: { nacioHidratando: boolean; clave?: string; alEsperar?: () => void; alEntrar: () => void },
): () => void {
  const decision = decidirAlMontar({
    hayObservador: typeof IntersectionObserver !== "undefined",
    reducirMovimiento: reducirMovimiento(),
    nacioHidratando,
    visibleYa: rectanguloVisible(el.getBoundingClientRect(), window.innerWidth, window.innerHeight),
    yaEntro: clave != null && yaEntraron.has(clave),
  });
  if (decision === "quieta") return () => {};
  const entrar = () => {
    if (!vaACorrer()) return;
    if (clave != null) yaEntraron.add(clave);
    alEntrar();
  };
  if (decision === "ya") {
    entrar();
    return () => {};
  }
  alEsperar?.();
  return vigilar(el, entrar);
}

const sinSuscripcion = () => () => {};

/**
 * ¿Este componente nació HIDRATANDO el HTML del servidor (ya pintado) o lo
 * montó el cliente (al navegar)? Durante la hidratación React usa la
 * instantánea del servidor (`false`); en un montaje de cliente, la del
 * navegador (`true`). Se guarda la del PRIMER render.
 */
export function useNacioHidratando(): RefObject<boolean> {
  const enCliente = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  return useRef(!enCliente);
}

/* ─────────────────────────────────────────────────────────────── El hook */

/**
 * Vigila el contenedor `ref` de una gráfica y devuelve la clase que hay que
 * ponerle (`className`). El `ref` es el de la propia gráfica (muchas ya lo
 * tienen para su lectura): se lee en un efecto, nunca al pintar.
 *
 * @param pintada  `false` mientras la gráfica pinta otra cosa en su lugar (su
 *   vacío): cuando pasa a `true`, empieza a vigilar el contenedor nuevo.
 * @param clave  para una gráfica que se vuelve a montar entera al cambiar algo
 *   (el panel de picos remonta con cada periodo): con la misma clave no repite.
 */
export function useEntraEnPantalla<T extends HTMLElement | SVGElement>(
  ref: RefObject<T | null>,
  { pintada = true, clave }: { pintada?: boolean; clave?: string } = {},
): string {
  const nacio = useNacioHidratando();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!pintada || !el) return;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let vigia: ReturnType<typeof setTimeout> | undefined;
    // Sin el atributo, la gráfica está entera: es su estado por defecto.
    const dejarDibujada = () => el.removeAttribute("data-entrada");
    const soltar = observarEntrada(el, {
      nacioHidratando: nacio.current,
      clave,
      alEntrar: () => {
        el.setAttribute("data-entrada", "entra");
        // Una animación que nace en pausa no va a correr: fuera, antes de pintar.
        if (animacionesDeEntrada(el).some((a) => a.playState === "paused")) {
          dejarDibujada();
          return;
        }
        // Los temporizadores no dependen de que el navegador pinte.
        vigia = setTimeout(() => {
          if (animacionesDeEntrada(el).some((a) => a.playState !== "finished" && (Number(a.currentTime) || 0) < VIGIA_MS / 2)) dejarDibujada();
        }, VIGIA_MS);
        reloj = setTimeout(dejarDibujada, DURACION_DE_ENTRADA_MS);
      },
    });
    return () => {
      soltar();
      clearTimeout(reloj);
      clearTimeout(vigia);
      dejarDibujada();
    };
  }, [ref, pintada, clave, nacio]);
  return styles.grafica;
}

/** La entrada en un `<div>`: para envolver una gráfica que es componente de servidor. */
export function EntradaDeGrafica({
  clave,
  className,
  children,
  ...resto
}: { clave?: string; className?: string; children: ReactNode } & Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "className"
>) {
  const ref = useRef<HTMLDivElement | null>(null);
  const claseDeEntrada = useEntraEnPantalla(ref, { clave });
  return (
    <div ref={ref} className={cn(claseDeEntrada, className)} {...resto}>
      {children}
    </div>
  );
}

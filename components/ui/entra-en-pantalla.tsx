"use client";

/**
 * LA ENTRADA DE UNA GRÁFICA, una sola vez (fase 4B del movimiento).
 *
 * `useEntraEnPantalla` vigila el contenedor de la gráfica (su `ref`) y da la
 * clase que lleva. La PRIMERA vez que el contenedor entra en pantalla (30 %, un único
 * `IntersectionObserver` para toda la app) se pone `data-entrada="entra"` y
 * las piezas marcadas con `ENTRA` (`lib/ui/entrada-en-pantalla.ts`) se
 * animan: las barras crecen desde abajo, las líneas se dibujan y las áreas
 * aparecen (`graficas.module.css`). A los 600 ms el atributo se quita y la
 * gráfica queda como cualquier otra: cambiar de medida, de periodo o de datos
 * NO repite la entrada.
 *
 * LA GRÁFICA ESTÁ DIBUJADA POR DEFECTO (25-dic-2026). Esconderla a la espera
 * y hacerla entrar son añadidos que solo se ponen si van a correr, con la
 * misma regla y el mismo vigía que `components/forma/entrada.ts`:
 *  · con el reloj de las animaciones parado (una página que no pinta cuadros)
 *    no se esconde: el observador llega con el pintado, y no llegaría;
 *  · si se escondió y a los 400 ms el reloj se ha parado, se enseña sin más;
 *  · al entrar, `animarEntrada` pone `data-entrada="entra"` solo con el reloj
 *    al día y lo quita si las animaciones no avanzan o nacen en pausa.
 *
 * El atributo lo pone el propio hook en el DOM, no React: así no hay ni un
 * render de más y el HTML del servidor sale tal cual, pintado. Cuándo se
 * esconde para entrar y cuándo no (lo que el servidor ya pintó a la vista no
 * se repinta), en `decidirAlMontar`.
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

import { animarEntrada, relojAlDia, VIGIA_MS, type OpcionesDeEntrada } from "@/components/forma/entrada";
import { cn } from "@/lib/utils";
import {
  decidirAlMontar,
  DURACION_DE_ENTRADA_MS,
  haEntrado,
  rectanguloVisible,
  UMBRAL_DE_ENTRADA,
} from "@/lib/ui/entrada-en-pantalla";

import styles from "./graficas.module.css";

/* ───────────────────────────────────────── Un observador para toda la app */

const avisos = new Map<Element, () => void>();
let observador: IntersectionObserver | null = null;

function vigilar(el: Element, alEntrar: () => void): () => void {
  if (!observador) {
    observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const alto = e.rootBounds?.height ?? window.innerHeight;
          if (!haEntrado(e.intersectionRatio, e.intersectionRect.height, alto)) continue;
          const aviso = avisos.get(e.target);
          avisos.delete(e.target);
          observador?.unobserve(e.target);
          aviso?.();
        }
      },
      { threshold: [0, 0.15, UMBRAL_DE_ENTRADA, 0.5, 1] },
    );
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

/**
 * Vigila `el` hasta que entra en pantalla. `alEsperar` se llama YA (antes de
 * pintar) si hay que esconderlo para que entre; `alEntrar`, cuando entra. Si
 * no hay que animar nada (ver `decidirAlMontar`) no se llama a ninguno.
 * `alRendirse`, si se da, deshace la espera sin entrada: se llama si a los
 * 400 ms sigue esperando y el reloj de las animaciones se ha parado (el
 * observador ya no va a avisar). Devuelve con qué dejar de vigilar.
 */
export function observarEntrada(
  el: Element,
  {
    nacioHidratando,
    clave,
    alEsperar,
    alEntrar,
    alRendirse,
  }: { nacioHidratando: boolean; clave?: string; alEsperar: () => void; alEntrar: () => void; alRendirse?: () => void },
): () => void {
  const decision = decidirAlMontar({
    hayObservador: typeof IntersectionObserver !== "undefined",
    reducirMovimiento: reducirMovimiento(),
    relojAlDia: relojAlDia(),
    nacioHidratando,
    visibleYa: rectanguloVisible(el.getBoundingClientRect(), window.innerWidth, window.innerHeight),
    yaEntro: clave != null && yaEntraron.has(clave),
  });
  if (decision === "quieta") return () => {};
  alEsperar();
  let vigia: ReturnType<typeof setTimeout> | undefined;
  const dejar = vigilar(el, () => {
    clearTimeout(vigia);
    if (clave != null) yaEntraron.add(clave);
    alEntrar();
  });
  if (alRendirse) {
    vigia = setTimeout(() => {
      if (relojAlDia()) return;
      dejar();
      alRendirse();
    }, VIGIA_MS);
  }
  return () => {
    clearTimeout(vigia);
    dejar();
  };
}

/** La entrada de una gráfica: el atributo que mira `graficas.module.css` y lo que tarda en quitarse. */
const DE_LA_GRAFICA: OpcionesDeEntrada = { atributo: "data-entrada", valor: "entra", dura: DURACION_DE_ENTRADA_MS };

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
    let deshacer: (() => void) | undefined;
    const soltar = observarEntrada(el, {
      nacioHidratando: nacio.current,
      clave,
      alEsperar: () => el.setAttribute("data-entrada", "espera"),
      alEntrar: () => {
        // Fuera la espera, y la entrada solo si va a correr: si no, queda dibujada.
        el.removeAttribute("data-entrada");
        deshacer = animarEntrada(el, undefined, DE_LA_GRAFICA);
      },
      alRendirse: () => el.removeAttribute("data-entrada"),
    });
    return () => {
      soltar();
      deshacer?.();
      el.removeAttribute("data-entrada");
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

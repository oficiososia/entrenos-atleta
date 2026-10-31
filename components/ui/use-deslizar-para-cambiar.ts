"use client";

/**
 * `useDeslizarParaCambiar` — deslizar en horizontal sobre un bloque para ir a
 * lo siguiente o a lo anterior. UNO para la app: lo usan la sesión de «Hoy»
 * (cambia de día, `components/hoy/hoy-screen.tsx`) y el contenido del
 * Calendario (cambia de semana o de mes,
 * `components/calendario/deslizar-periodo.tsx`). Las reglas y los números
 * (umbral 56 px, franja del borde 24 px, resistencia) viven en
 * `lib/ui/gesto-horizontal.ts`, sin DOM y con su test.
 *
 * Devuelve las props que se esparcen sobre el bloque:
 *
 *  · Solo con el DEDO (`pointerType === "touch"`): con ratón o lápiz no hay
 *    gesto, y en escritorio quedan la tira, las flechas y el teclado. Nunca es
 *    la única forma de cambiar.
 *  · `touch-action: pan-y pinch-zoom`: el navegador sigue haciendo el scroll
 *    vertical y el zoom con dos dedos; lo lateral nos llega a nosotros. Si el
 *    gesto resulta vertical, el navegador lo desplaza y manda `pointercancel`.
 *  · Un toque sigue siendo un toque: el puntero no se captura hasta que el
 *    gesto es claramente lateral (capturarlo antes llevaría el `click` al
 *    bloque y no al botón), y el `click` que llega tras un arrastre se traga.
 *  · Mientras se arrastra, el bloque sigue al dedo con resistencia (`translate`,
 *    solo compositor). Al soltar vuelve a su sitio con el muelle de la casa
 *    (`--ease-spring`, `--dur-base`); si el gesto pasa el umbral, además se
 *    avisa (`haptic("light")`) y se llama a `alSiguiente`/`alAnterior`, que
 *    navegan (la entrada del contenido nuevo la pone su `<CambioDeContenido>`).
 *  · Con `prefers-reduced-motion` el gesto funciona igual, pero el bloque no
 *    sigue al dedo.
 *  · Lo que no quiere el gesto (un deslizador, algo que arrastra de lado) lleva
 *    `data-sin-gesto` y se respeta. Lo que llega por un portal (una hoja
 *    abierta desde dentro del bloque) tampoco cuenta.
 *
 * `null` en `alSiguiente`/`alAnterior` = hacia ese lado no hay nada (el último
 * día de la semana en «Hoy»): el bloque se resiste más y no cambia.
 */
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { useRef } from "react";

import { haptic } from "@/lib/ui/haptic";
import { decidir, empiezaEnElBorde, reconocer, seguirAlDedo, direccionDe } from "@/lib/ui/gesto-horizontal";

/** Tras un arrastre, el `click` que el navegador pueda mandar todavía no es un toque. */
const TRAGAR_CLICK_MS = 400;
/** Lo que tarda la vuelta con el muelle (≥ `--dur-base`), para limpiar el estilo. */
const LIMPIAR_MS = 400;

type Gesto = {
  id: number;
  x0: number;
  y0: number;
  fase: "esperando" | "horizontal";
  seguir: boolean;
};

const ESTILO: CSSProperties = { touchAction: "pan-y pinch-zoom" };

function mueveMenos(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function volverASuSitio(el: HTMLElement) {
  if (!el.style.translate) return;
  el.style.transition = "translate var(--dur-base) var(--ease-spring)";
  el.style.translate = "";
  window.setTimeout(() => {
    el.style.transition = "";
  }, LIMPIAR_MS);
}

export function useDeslizarParaCambiar({
  alSiguiente,
  alAnterior,
}: {
  alSiguiente: (() => void) | null;
  alAnterior: (() => void) | null;
}) {
  const gesto = useRef<Gesto | null>(null);
  const tragarClickHasta = useRef(0);
  const hay = { siguiente: alSiguiente != null, anterior: alAnterior != null };

  function soltar(el: HTMLElement) {
    gesto.current = null;
    volverASuSitio(el);
  }

  return {
    style: ESTILO,

    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.pointerType !== "touch" || !e.isPrimary) return;
      const destino = e.target as Element | null;
      // Los eventos de React suben también desde los portales: una hoja que
      // se abre desde dentro del bloque (el reloj, el feedback) no está DENTRO
      // en el DOM, y deslizar en ella no debe cambiar de día.
      if (!destino || !e.currentTarget.contains(destino)) return;
      if (destino.closest?.('[data-sin-gesto], input[type="range"]')) return;
      if (empiezaEnElBorde(e.clientX, window.innerWidth)) return;
      gesto.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, fase: "esperando", seguir: !mueveMenos() };
    },

    onPointerMove(e: PointerEvent<HTMLElement>) {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      const el = e.currentTarget;

      if (g.fase === "esperando") {
        const r = reconocer(dx, dy);
        if (r === "esperando") return;
        if (r === "vertical") {
          gesto.current = null; // es scroll: del navegador
          return;
        }
        g.fase = "horizontal";
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Sin captura el gesto sigue mientras el dedo esté encima.
        }
      }

      if (g.seguir) {
        el.style.transition = "none";
        el.style.translate = `${seguirAlDedo(dx, hay[direccionDe(dx)]).toFixed(1)}px 0`;
      }
    },

    onPointerUp(e: PointerEvent<HTMLElement>) {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      const el = e.currentTarget;
      if (g.fase === "horizontal") {
        tragarClickHasta.current = performance.now() + TRAGAR_CLICK_MS;
        const dir = decidir(e.clientX - g.x0, e.clientY - g.y0, hay);
        soltar(el);
        if (dir) {
          haptic("light");
          (dir === "siguiente" ? alSiguiente : alAnterior)?.();
        }
        return;
      }
      soltar(el);
    },

    onPointerCancel(e: PointerEvent<HTMLElement>) {
      const g = gesto.current;
      if (!g || e.pointerId !== g.id) return;
      soltar(e.currentTarget);
    },

    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (performance.now() < tragarClickHasta.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}

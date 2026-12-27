"use client";

import { useCallback, useEffect, useRef, type RefCallback } from "react";

import { empiezaEnElBorde, reconocer } from "@/lib/ui/gesto-horizontal";
import { dockDeTramos, ESPERA_DE_LA_LUPA, type Tramo } from "@/lib/ui/lupa";

/**
 * LA LUPA BAJO EL DEDO (27-dic-2026): un gesto para las gráficas, las barras
 * y la barra de pestañas. La cuenta, en `lib/ui/lupa.ts`.
 *
 *  · Sale al deslizar de lado (`umbral`) o al mantener el dedo quieto
 *    (`espera`). Un toque o el principio de un desplazamiento no la sacan.
 *  · Mientras está, el elemento lleva `data-lupa`: el tamaño lo pone el CSS,
 *    solo con `scale` y `translate`, y React no repinta nada.
 *  · En vertical la página sigue; pegado al borde de la pantalla el gesto es
 *    del sistema. Con la lupa puesta, el dedo ya no desplaza la página.
 *  · Devuelve el `ref` del elemento (una función, así sigue puesta si React lo
 *    cambia por otro: la gráfica de forma al cambiar de rango).
 *  · Con movimiento reducido `data-lupa` se pone igual (el valor junto al
 *    punto se lee); quien agranda es el CSS y ahí no lo hace.
 */

export function sinMovimiento(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface OpcionesDeLupa {
  /** Px de lado que la sacan. */
  umbral?: number;
  /** Ms quieto que la sacan; `null`, solo deslizando. */
  espera?: number | null;
  /** Solo con el dedo o el lápiz (la barra de pestañas ya tiene su efecto con el ratón). */
  soloTactil?: boolean;
  alSacar?: (el: HTMLElement) => void;
  alMover?: (x: number, y: number, el: HTMLElement) => void;
  /** `cancelado`: el navegador se quedó con el gesto (se desplaza, llega una llamada). */
  alSoltar?: (x: number, y: number, cancelado: boolean, el: HTMLElement) => void;
}

export function useLupa(opciones: OpcionesDeLupa = {}): RefCallback<HTMLElement> {
  const ultimas = useRef(opciones);
  useEffect(() => {
    ultimas.current = opciones;
  });

  return useCallback((el: HTMLElement | null) => {
    if (!el) return;
    let g: { id: number; x: number; y: number; ahoraX: number; ahoraY: number; borde: boolean; fuera: boolean; timer: number } | null = null;

    const sacar = () => {
      if (!g || el.hasAttribute("data-lupa")) return;
      window.clearTimeout(g.timer);
      el.setAttribute("data-lupa", "");
      ultimas.current.alSacar?.(el);
      ultimas.current.alMover?.(g.ahoraX, g.ahoraY, el);
    };
    const alApretar = (e: PointerEvent) => {
      if (e.button > 0 || !e.isPrimary || (ultimas.current.soloTactil && e.pointerType === "mouse")) return;
      if (g) window.clearTimeout(g.timer);
      const { espera = ESPERA_DE_LA_LUPA } = ultimas.current;
      g = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        ahoraX: e.clientX,
        ahoraY: e.clientY,
        borde: e.pointerType !== "mouse" && empiezaEnElBorde(e.clientX, window.innerWidth),
        fuera: false,
        timer: 0,
      };
      if (espera != null && !g.borde) g.timer = window.setTimeout(sacar, espera);
    };
    const alMover = (e: PointerEvent) => {
      if (!g || g.fuera || e.pointerId !== g.id) return;
      g.ahoraX = e.clientX;
      g.ahoraY = e.clientY;
      if (el.hasAttribute("data-lupa")) {
        ultimas.current.alMover?.(e.clientX, e.clientY, el);
        return;
      }
      const que = reconocer(e.clientX - g.x, e.clientY - g.y, ultimas.current.umbral ?? 6);
      if (que === "horizontal" && !g.borde) sacar();
      else if (que !== "esperando") {
        g.fuera = true;
        window.clearTimeout(g.timer);
      }
    };
    const alSoltar = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      window.clearTimeout(g.timer);
      g = null;
      if (!el.hasAttribute("data-lupa")) return;
      el.removeAttribute("data-lupa");
      ultimas.current.alSoltar?.(e.clientX, e.clientY, e.type === "pointercancel", el);
    };
    const frenar = (e: TouchEvent) => {
      if (el.hasAttribute("data-lupa") && e.cancelable) e.preventDefault();
    };

    el.addEventListener("pointerdown", alApretar);
    // En la ventana: con el ratón se puede soltar fuera del elemento.
    window.addEventListener("pointermove", alMover);
    window.addEventListener("pointerup", alSoltar);
    window.addEventListener("pointercancel", alSoltar);
    el.addEventListener("touchmove", frenar, { passive: false });
    return () => {
      if (g) window.clearTimeout(g.timer);
      el.removeAttribute("data-lupa");
      el.removeEventListener("pointerdown", alApretar);
      window.removeEventListener("pointermove", alMover);
      window.removeEventListener("pointerup", alSoltar);
      window.removeEventListener("pointercancel", alSoltar);
      el.removeEventListener("touchmove", frenar);
    };
  }, []);
}

/** Lo que mide el sitio que se ensancha a cada lado del dedo (px) y cuánto. */
const DOCK = { radio: 60, fuerza: 0.7 };

/**
 * Las barras como el Dock: el `ref` que devuelve es el de la caja que se toca;
 * cada `[data-barra]` de dentro recibe `--lx` (px que se aparta) y `--lz`
 * (cuánto se ensancha). Las barras se miden una vez, al salir la lupa.
 */
export function useBarrasConLupa(): RefCallback<HTMLElement> {
  const medidas = useRef<{ barras: HTMLElement[]; tramos: Tramo[]; ancho: number } | null>(null);
  return useLupa({
    alSacar: (el) => {
      if (sinMovimiento()) return;
      const barras = Array.from(el.querySelectorAll<HTMLElement>("[data-barra]"));
      if (barras.length === 0) return;
      const origen = barras[0]!.offsetLeft;
      const tramos = barras.map((b) => ({ inicio: b.offsetLeft - origen, fin: b.offsetLeft - origen + b.offsetWidth }));
      medidas.current = { barras, tramos, ancho: tramos[tramos.length - 1]!.fin };
    },
    alMover: (x, _y, el) => {
      const m = medidas.current;
      if (!m) return;
      const foco = Math.min(m.ancho, Math.max(0, x - el.getBoundingClientRect().left));
      dockDeTramos(m.tramos, foco, { ...DOCK, ancho: m.ancho }).forEach((t, i) => {
        m.barras[i]!.style.setProperty("--lx", `${t.x.toFixed(1)}px`);
        m.barras[i]!.style.setProperty("--lz", t.z.toFixed(3));
      });
    },
    alSoltar: () => {
      for (const b of medidas.current?.barras ?? []) {
        b.style.removeProperty("--lx");
        b.style.removeProperty("--lz");
      }
      medidas.current = null;
    },
  });
}

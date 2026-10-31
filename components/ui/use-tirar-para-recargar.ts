"use client";

/**
 * `useTirarParaRecargar` — con el scroll arriba del todo, tirar hacia abajo
 * con el dedo para volver a pedir los datos de la pantalla. UNO para la app:
 * lo pone `<TirarParaRecargar>` (`components/ui/tirar-para-recargar.tsx`) en
 * «Hoy» (`app/(app)/page.tsx`) y en «Actividades»
 * (`app/(app)/actividades/page.tsx`). Las reglas y los números (umbral de
 * 68 px de indicador, resistencia, reposo) viven en
 * `lib/ui/tirar-para-recargar.ts`, sin DOM y con su test.
 *
 *  · Recargar es `router.refresh()` dentro de una transición: vuelve a pedir al
 *    servidor lo que pinta la pantalla, y nada más. NO trae lo del reloj (eso es
 *    «Traer ya», `components/actividades/traer-ahora.tsx`, que sigue siendo un
 *    botón). Mientras la transición dura, el indicador gira en su sitio; al
 *    acabar, sube y se va con el muelle de la casa.
 *  · Sobre el ÁREA DE SCROLL DEL SHELL (`.scroll`, `components/ui/app-shell.tsx`):
 *    en (app) el documento no desplaza, desplaza ella. Se busca subiendo desde
 *    el indicador: el primer antepasado que desplaza en vertical.
 *  · Con EVENTOS TÁCTILES y un `touchmove` no pasivo, como cerrar una hoja
 *    (`use-arrastrar-para-cerrar.ts`): para quedarse el gesto hay que cancelar
 *    el primer movimiento hacia abajo, antes de que el navegador arranque su
 *    rebote (iOS) o su propio «tirar para recargar» (Chrome Android, la PWA).
 *    Así no hay dos. Además, mientras dura, el área lleva
 *    `overscroll-behavior-y: contain` (ya la tiene en su CSS; aquí se asegura y
 *    se devuelve como estaba). Si el navegador ya está desplazando
 *    (`touchmove` no cancelable), el gesto es suyo.
 *  · Solo arriba del todo y solo hacia abajo; de lado, hacia arriba o con un
 *    scroll interior desplazado entre el dedo y el área, es scroll normal
 *    (`loQueHayBajoElDedo`, `components/ui/bajo-el-dedo.ts`). Tampoco empieza
 *    con una hoja o un diálogo abiertos (`scrollBloqueado`), ni desde algo con
 *    `data-sin-gesto`, un deslizador o el campo que se está escribiendo, ni con
 *    una recarga en marcha.
 *  · Con `prefers-reduced-motion` funciona igual, pero el indicador no baja ni
 *    gira con el dedo: aparece en su sitio, en fundido.
 *  · El `click` que pueda llegar tras un tirón no es un toque: se traga.
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type RefObject } from "react";

import { loQueHayBajoElDedo } from "@/components/ui/bajo-el-dedo";
import { scrollBloqueado } from "@/lib/ui/bloquear-scroll";
import { haptic } from "@/lib/ui/haptic";
import {
  REPOSO,
  debeRecargar,
  decidirInicio,
  progresoDe,
  retenerMientrasEspera,
  tirado,
} from "@/lib/ui/tirar-para-recargar";

/** Tras un tirón, el `click` que el navegador pueda mandar todavía no es un toque. */
const TRAGAR_CLICK_MS = 400;
/** Lo que tarda la vuelta con el muelle (≥ `--dur-base`), para limpiar el estilo. */
const LIMPIAR_MS = 400;
/** Si la recarga no avisa de que acabó, el indicador se va igual pasado este tiempo, en ms. */
const COMO_MUCHO_MS = 10000;
/** Lo que asoma el indicador sobre el borde de arriba antes de bajar, en px (su diámetro). */
const DIAMETRO = 40;

type Gesto = {
  id: number;
  x0: number;
  y0: number;
  enLoAlto: boolean;
  fase: "esperando" | "tirando";
  seguir: boolean;
  bajado: number;
};

function mueveMenos(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** El primer antepasado que desplaza en vertical: el área de scroll del shell. */
function areaDeScroll(desde: HTMLElement): HTMLElement | null {
  for (let el = desde.parentElement; el; el = el.parentElement) {
    const y = getComputedStyle(el).overflowY;
    if (y === "auto" || y === "scroll") return el;
  }
  return null;
}

function buscarToque(lista: TouchList, id: number): Touch | null {
  for (let i = 0; i < lista.length; i++) if (lista[i].identifier === id) return lista[i];
  return null;
}

export function useTirarParaRecargar({
  indicador,
  flecha,
}: {
  /** El indicador (`position: fixed`), que además sirve de ancla para encontrar el área. */
  indicador: RefObject<HTMLElement | null>;
  /** Lo que gira con el progreso dentro del indicador. */
  flecha: RefObject<HTMLElement | null>;
}): { recargando: boolean } {
  const router = useRouter();
  const [recargando, empezar] = useTransition();
  const ocupado = useRef(false);
  const volver = useRef<() => void>(() => {});

  useEffect(() => {
    const ind = indicador.current;
    const area = ind ? areaDeScroll(ind) : null;
    if (!ind || !area) return;
    let gesto: Gesto | null = null;
    let tragarClickHasta = 0;
    let limpieza = 0;
    let comoMucho = 0;
    let overscrollAntes: string | null = null;

    function colocar() {
      if (!ind) return;
      // Centrado sobre el contenido de la página (su `<Page>`) y justo por
      // encima de donde empieza: baja desde ahí.
      const caja = (ind.parentElement ?? area!).getBoundingClientRect();
      const arriba = Math.max(caja.top, area!.getBoundingClientRect().top);
      ind.style.left = `${(caja.left + caja.width / 2).toFixed(1)}px`;
      ind.style.top = `${(arriba - DIAMETRO).toFixed(1)}px`;
    }

    function pintar(bajado: number, seguir: boolean) {
      if (!ind) return;
      const progreso = progresoDe(bajado);
      ind.style.transition = "none";
      ind.style.opacity = String(Math.min(1, progreso * 1.4));
      ind.style.translate = `-50% ${(seguir ? bajado : REPOSO).toFixed(1)}px`;
      if (debeRecargar(bajado)) ind.dataset.listo = "";
      else delete ind.dataset.listo;
      const f = flecha.current;
      if (f && seguir) f.style.rotate = `${(progreso * 180).toFixed(1)}deg`;
    }

    function devolverOverscroll() {
      if (overscrollAntes == null) return;
      area!.style.overscrollBehaviorY = overscrollAntes;
      overscrollAntes = null;
    }

    function irse() {
      if (!ind) return;
      ind.style.transition =
        "translate var(--dur-base) var(--ease-spring), opacity var(--dur-base) var(--ease-out)";
      ind.style.translate = "-50% 0px";
      ind.style.opacity = "0";
      delete ind.dataset.listo;
      window.clearTimeout(limpieza);
      limpieza = window.setTimeout(() => {
        if (gesto || ocupado.current) return;
        ind.style.transition = "";
        ind.style.translate = "";
        ind.style.opacity = "";
        if (flecha.current) flecha.current.style.rotate = "";
      }, LIMPIAR_MS);
    }
    volver.current = () => {
      window.clearTimeout(comoMucho);
      ocupado.current = false;
      irse();
    };

    function soltarSinMas() {
      gesto = null;
      devolverOverscroll();
      irse();
    }

    function alEmpezar(e: TouchEvent) {
      if (e.touches.length !== 1) {
        // Un segundo dedo (zoom): no es un tirón.
        if (gesto?.fase === "tirando") soltarSinMas();
        gesto = null;
        return;
      }
      if (ocupado.current || scrollBloqueado()) return;
      const toque = e.changedTouches[0];
      const destino = e.target instanceof Element ? e.target : null;
      if (!toque || !destino || !area!.contains(destino)) return;
      const visto = loQueHayBajoElDedo(destino, area!);
      if (!visto || !visto.enLoAlto) return;
      gesto = {
        id: toque.identifier,
        x0: toque.clientX,
        y0: toque.clientY,
        enLoAlto: true,
        fase: "esperando",
        seguir: !mueveMenos(),
        bajado: 0,
      };
    }

    function alMover(e: TouchEvent) {
      const g = gesto;
      if (!g) return;
      const toque = buscarToque(e.changedTouches, g.id);
      if (!toque) return;
      const dx = toque.clientX - g.x0;
      const dy = toque.clientY - g.y0;

      if (g.fase === "esperando") {
        // Si el navegador ya está desplazando, el gesto es suyo.
        if (!e.cancelable) {
          gesto = null;
          return;
        }
        // Puede haberse desplazado desde que el dedo tocó (una inercia).
        const enLoAlto = g.enLoAlto && area!.scrollTop <= 0;
        const inicio = decidirInicio(dx, dy, enLoAlto);
        if (inicio === "soltar") {
          gesto = null;
          return;
        }
        if (inicio === "esperando") {
          if (retenerMientrasEspera(dx, dy, enLoAlto)) e.preventDefault();
          return;
        }
        g.fase = "tirando";
        window.clearTimeout(limpieza);
        overscrollAntes = area!.style.overscrollBehaviorY;
        area!.style.overscrollBehaviorY = "contain";
        colocar();
      }

      if (e.cancelable) e.preventDefault();
      g.bajado = tirado(dy);
      pintar(g.bajado, g.seguir);
    }

    function alSoltar(e: TouchEvent) {
      const g = gesto;
      if (!g || !buscarToque(e.changedTouches, g.id)) return;
      gesto = null;
      if (g.fase !== "tirando") return;
      tragarClickHasta = performance.now() + TRAGAR_CLICK_MS;
      devolverOverscroll();
      if (!debeRecargar(g.bajado)) {
        irse();
        return;
      }
      haptic("light");
      ocupado.current = true;
      // En su sitio y girando hasta que llegue lo nuevo (`recargando`).
      if (ind) {
        ind.style.transition = g.seguir ? "translate var(--dur-base) var(--ease-spring)" : "none";
        ind.style.translate = `-50% ${REPOSO}px`;
        ind.style.opacity = "1";
      }
      empezar(() => {
        router.refresh();
      });
      window.clearTimeout(comoMucho);
      comoMucho = window.setTimeout(() => {
        if (ocupado.current) volver.current();
      }, COMO_MUCHO_MS);
    }

    function alCancelar(e: TouchEvent) {
      const g = gesto;
      if (!g || !buscarToque(e.changedTouches, g.id)) return;
      if (g.fase === "tirando") soltarSinMas();
      else gesto = null;
    }

    function alPulsar(e: MouseEvent) {
      if (performance.now() < tragarClickHasta) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    area.addEventListener("touchstart", alEmpezar, { passive: true });
    // No pasivo: es lo que permite quedarse el gesto en vez del scroll.
    area.addEventListener("touchmove", alMover, { passive: false });
    area.addEventListener("touchend", alSoltar);
    area.addEventListener("touchcancel", alCancelar);
    area.addEventListener("click", alPulsar, true);
    return () => {
      area.removeEventListener("touchstart", alEmpezar);
      area.removeEventListener("touchmove", alMover);
      area.removeEventListener("touchend", alSoltar);
      area.removeEventListener("touchcancel", alCancelar);
      area.removeEventListener("click", alPulsar, true);
      window.clearTimeout(limpieza);
      window.clearTimeout(comoMucho);
      devolverOverscroll();
    };
    // `router` es estable; `empezar` también.
  }, [indicador, flecha, router, empezar]);

  // Acabó la recarga: el indicador sube y se va.
  const estaba = useRef(false);
  useEffect(() => {
    if (estaba.current && !recargando) volver.current();
    estaba.current = recargando;
  }, [recargando]);

  return { recargando };
}

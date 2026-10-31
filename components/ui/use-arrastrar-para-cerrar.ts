"use client";

/**
 * `useArrastrarParaCerrar` — bajar la hoja inferior con el dedo para cerrarla.
 * Lo usa SOLO `<Sheet>` (`components/ui/sheet.tsx`), así que todas las hojas de
 * la app lo tienen. Las reglas y los números (zonas, 30 % del alto, velocidad,
 * resistencia hacia arriba) viven en `lib/ui/gesto-hoja.ts`, sin DOM y con su
 * test; es el gemelo vertical de `useDeslizarParaCambiar`
 * (`components/ui/use-deslizar-para-cambiar.ts`) y sigue su patrón:
 *
 *  · Solo con el DEDO y solo en móvil: a partir de 1024 px la hoja es un
 *    diálogo centrado y no se arrastra (ni con una pantalla táctil). Cerrar
 *    sigue pudiéndose con «Cerrar», el fondo y Escape: el gesto nunca es la
 *    única forma.
 *  · Con EVENTOS TÁCTILES y no de puntero, y esa es la diferencia con el gesto
 *    horizontal: desde el cuerpo de la hoja el arrastre empieza justo donde el
 *    navegador empezaría su propio scroll (o el rebote de iOS en lo alto), y
 *    para quedárselo hay que cancelar el `touchmove`. Con eventos de puntero
 *    no se puede (el navegador ya ha decidido y manda `pointercancel`); con un
 *    `touchmove` no pasivo, sí.
 *  · Lo que no quiere el gesto se respeta: `[data-sin-gesto]`, un deslizador,
 *    lo que pone su propio `touch-action` sin `pan-y` (el mapa del recorrido),
 *    el campo que se está escribiendo y los scroll interiores que no están
 *    arriba del todo (`loQueHayBajoElDedo`, `components/ui/bajo-el-dedo.ts`,
 *    el mismo que usa «tirar para recargar»).
 *  · Mientras se arrastra, la hoja sigue al dedo (`translate`, solo
 *    compositor) y el fondo se aclara en proporción. Al soltar: o se cierra
 *    (`alCerrar`, y la salida la anima `<Sheet>` desde donde esté la hoja) o
 *    vuelve con el muelle de la casa (`--ease-spring`, `--dur-base`).
 *  · Con `prefers-reduced-motion` el gesto funciona igual, pero la hoja no
 *    sigue al dedo: solo el fondo se aclara.
 *  · El `click` que pueda llegar tras un arrastre no es un toque: se traga.
 */
import { useEffect, useRef, type RefObject } from "react";

import { loQueHayBajoElDedo } from "@/components/ui/bajo-el-dedo";
import { haptic } from "@/lib/ui/haptic";
import {
  ALTO_ASA,
  debeCerrar,
  decidirInicio,
  opacidadDelFondo,
  retenerMientrasEspera,
  seguirLaHoja,
  velocidadDe,
  VENTANA_VELOCIDAD,
  type Muestra,
  type ZonaDeHoja,
} from "@/lib/ui/gesto-hoja";

/** El ancho a partir del cual la hoja es un diálogo (el mismo corte de `sheet.module.css`). */
const ESCRITORIO = "(min-width: 1024px)";
/** Tras un arrastre, el `click` que el navegador pueda mandar todavía no es un toque. */
const TRAGAR_CLICK_MS = 400;
/** Lo que tarda la vuelta con el muelle (≥ `--dur-base`), para limpiar el estilo. */
const LIMPIAR_MS = 400;

type Gesto = {
  id: number;
  x0: number;
  y0: number;
  zona: ZonaDeHoja;
  enLoAlto: boolean;
  fase: "esperando" | "arrastrando";
  seguir: boolean;
  alto: number;
  desplazado: number;
  muestras: Muestra[];
};

function coincide(consulta: string): boolean {
  try {
    return window.matchMedia(consulta).matches;
  } catch {
    return false;
  }
}

function buscarToque(lista: TouchList, id: number): Touch | null {
  for (let i = 0; i < lista.length; i++) if (lista[i].identifier === id) return lista[i];
  return null;
}

export function useArrastrarParaCerrar({
  panel,
  fondo,
  activo,
  alCerrar,
}: {
  panel: RefObject<HTMLElement | null>;
  fondo: RefObject<HTMLElement | null>;
  activo: boolean;
  alCerrar: () => void;
}) {
  // Por referencia, como en `<Sheet>`: quien la usa pasa funciones nuevas en
  // cada render y no deben volver a poner los escuchadores.
  const cerrar = useRef(alCerrar);
  useEffect(() => {
    cerrar.current = alCerrar;
  });

  useEffect(() => {
    const hoja = panel.current;
    if (!activo || !hoja) return;
    let gesto: Gesto | null = null;
    let tragarClickHasta = 0;
    let limpieza = 0;

    function pintar(desplazado: number, alto: number, seguir: boolean) {
      const capa = fondo.current;
      if (seguir && hoja) {
        hoja.style.transition = "none";
        hoja.style.translate = `0 ${desplazado.toFixed(1)}px`;
      }
      if (capa) {
        capa.style.transition = "none";
        capa.style.opacity = String(opacidadDelFondo(desplazado, alto));
      }
    }

    function quitarEstilos() {
      window.clearTimeout(limpieza);
      const capa = fondo.current;
      if (hoja) {
        hoja.style.transition = "";
        hoja.style.translate = "";
      }
      if (capa) {
        capa.style.transition = "";
        capa.style.opacity = "";
      }
    }

    function volverASuSitio() {
      const capa = fondo.current;
      if (hoja) {
        hoja.style.transition = "translate var(--dur-base) var(--ease-spring)";
        hoja.style.translate = "";
      }
      if (capa) {
        capa.style.transition = "opacity var(--dur-base) var(--ease-out)";
        capa.style.opacity = "";
      }
      window.clearTimeout(limpieza);
      limpieza = window.setTimeout(() => {
        if (gesto) return;
        if (hoja) hoja.style.transition = "";
        if (fondo.current) fondo.current.style.transition = "";
      }, LIMPIAR_MS);
    }

    function alEmpezar(e: TouchEvent) {
      if (e.touches.length !== 1) {
        // Un segundo dedo (zoom): el gesto no es de la hoja.
        if (gesto?.fase === "arrastrando") volverASuSitio();
        gesto = null;
        return;
      }
      if (!hoja || coincide(ESCRITORIO)) return;
      const toque = e.changedTouches[0];
      const destino = e.target instanceof Element ? e.target : null;
      if (!toque || !destino || !hoja.contains(destino)) return;
      const visto = loQueHayBajoElDedo(destino, hoja);
      if (!visto) return;
      // El asa es la franja de arriba del CONTENIDO de la hoja (el tirador y su
      // aire): con la hoja desplazada hacia abajo, ya no está a la vista.
      const desdeArriba = toque.clientY - hoja.getBoundingClientRect().top + hoja.scrollTop;
      const zona: ZonaDeHoja = desdeArriba < ALTO_ASA ? "asa" : visto.cabecera ? "cabecera" : "cuerpo";
      gesto = {
        id: toque.identifier,
        x0: toque.clientX,
        y0: toque.clientY,
        zona,
        enLoAlto: visto.enLoAlto,
        fase: "esperando",
        seguir: !coincide("(prefers-reduced-motion: reduce)"),
        alto: 0,
        desplazado: 0,
        muestras: [{ t: e.timeStamp, y: toque.clientY }],
      };
    }

    function alMover(e: TouchEvent) {
      const g = gesto;
      if (!g || !hoja) return;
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
        const inicio = decidirInicio(g.zona, dx, dy, g.enLoAlto);
        if (inicio === "soltar") {
          gesto = null;
          return;
        }
        if (inicio === "esperando") {
          if (retenerMientrasEspera(g.zona, dx, dy, g.enLoAlto)) e.preventDefault();
          return;
        }
        g.fase = "arrastrando";
        g.alto = hoja.getBoundingClientRect().height;
        window.clearTimeout(limpieza);
      }

      if (e.cancelable) e.preventDefault();
      g.desplazado = seguirLaHoja(dy);
      g.muestras.push({ t: e.timeStamp, y: toque.clientY });
      // Solo hace falta el final del gesto para la velocidad.
      while (g.muestras.length > 2 && e.timeStamp - g.muestras[0].t > VENTANA_VELOCIDAD * 2) g.muestras.shift();
      pintar(g.desplazado, g.alto, g.seguir);
    }

    function alSoltar(e: TouchEvent) {
      const g = gesto;
      if (!g) return;
      const toque = buscarToque(e.changedTouches, g.id);
      if (!toque) return;
      gesto = null;
      if (g.fase !== "arrastrando") return;
      tragarClickHasta = performance.now() + TRAGAR_CLICK_MS;
      g.muestras.push({ t: e.timeStamp, y: toque.clientY });
      if (debeCerrar(g.desplazado, velocidadDe(g.muestras), g.alto)) {
        // Sin estilos en línea: la salida de `<Sheet>` (su clase `saliendo`)
        // arranca desde donde está la hoja ahora, que es lo último pintado.
        quitarEstilos();
        haptic("light");
        cerrar.current();
      } else {
        volverASuSitio();
      }
    }

    function alCancelar(e: TouchEvent) {
      const g = gesto;
      if (!g || !buscarToque(e.changedTouches, g.id)) return;
      gesto = null;
      if (g.fase === "arrastrando") volverASuSitio();
    }

    function alPulsar(e: MouseEvent) {
      if (performance.now() < tragarClickHasta) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    hoja.addEventListener("touchstart", alEmpezar, { passive: true });
    // No pasivo: es lo que permite quedarse el gesto en vez del scroll.
    hoja.addEventListener("touchmove", alMover, { passive: false });
    hoja.addEventListener("touchend", alSoltar);
    hoja.addEventListener("touchcancel", alCancelar);
    hoja.addEventListener("click", alPulsar, true);
    return () => {
      hoja.removeEventListener("touchstart", alEmpezar);
      hoja.removeEventListener("touchmove", alMover);
      hoja.removeEventListener("touchend", alSoltar);
      hoja.removeEventListener("touchcancel", alCancelar);
      hoja.removeEventListener("click", alPulsar, true);
      // Si se cierra por otro camino a mitad de arrastre o de la vuelta, que
      // la salida no herede los estilos en línea.
      quitarEstilos();
    };
  }, [activo, panel, fondo]);
}

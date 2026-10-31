"use client";

/**
 * `<DeslizarLaSesion>` — deslizar con el dedo la tarjeta de una sesión
 * PENDIENTE: a la derecha la marca hecha, a la izquierda la salta. Envuelve la
 * tarjeta del detalle del día (`components/assignment-card.tsx`, dentro de su
 * `<SesionConEstado>`). Las reglas y los números (umbral del 38 % del ancho o
 * gesto rápido, borde de 24 px, lateral contra scroll) viven en
 * `lib/ui/deslizar-la-sesion.ts`, sin DOM y con su test.
 *
 *  · NO es otra forma de escribir: al soltar pasado el umbral PULSA el botón
 *    de la propia tarjeta («Marcar hecho» o «Saltar», con `click()`), así que
 *    pasa exactamente lo mismo que con el dedo en el botón —el optimismo, el
 *    aviso con «Deshacer» y `haptic("success")` al marcar; el giro de su icono
 *    y el aviso de fallo al saltar—. Si el botón no está o está ocupado, no
 *    pasa nada. Los botones siguen siendo la vía principal (y la única con
 *    ratón, teclado o lector de pantalla); el fondo revelado es `aria-hidden`.
 *  · Solo con el DEDO, solo en una sesión pendiente y asentada (ni hecha, ni
 *    saltada, ni con una escritura en vuelo): en las demás no hay gesto.
 *  · `touch-action: pan-y pinch-zoom`: el scroll vertical y el zoom siguen
 *    siendo del navegador. Hasta la holgura no se decide nada; si es vertical,
 *    se suelta. Lo que empieza en la franja de 24 px del borde es del sistema
 *    (el «atrás» de iOS). No arranca desde un campo de texto, un desplegable,
 *    algo con `data-sin-gesto` ni lo que llega por un portal (la hoja de
 *    «Enviar al reloj»).
 *  · La tarjeta sigue al dedo y deja ver el fondo: verde de éxito con el check
 *    al ir a la derecha, neutro con el icono de saltar a la izquierda. Al
 *    cruzar el umbral, un «clic» (`haptic("light")`) y el icono se asienta; al
 *    soltar, la tarjeta vuelve a su sitio con el muelle de la casa
 *    (`--ease-spring`, `--dur-base`), haya acción o no.
 *  · Con `prefers-reduced-motion` funciona igual, pero la tarjeta no se mueve:
 *    el fondo aparece ENCIMA, en fundido, a medida que se acerca al umbral.
 *  · El `click` que llegue tras un arrastre no es un toque y se traga (solo
 *    los de verdad: el `click()` con el que se pulsa el botón pasa).
 *
 * CONVIVENCIA CON OTROS GESTOS. Mientras hay gesto, el envoltorio lleva
 * `data-sin-gesto`: un deslizar de periodo o de día que la envolviera
 * (`useDeslizarParaCambiar`) lo respeta y no arranca aquí — empezado SOBRE
 * una sesión pendiente, el gesto es de la tarjeta; fuera, del bloque. Hoy el
 * detalle del día no tiene ninguno, y en «Hoy» (donde deslizar la sesión
 * cambia de día) esta pieza no se usa: decisión del dueño, 31-oct.
 */
import type { CSSProperties, MouseEvent, PointerEvent, ReactNode } from "react";
import { useRef } from "react";
import { SkipForward } from "lucide-react";

import { useSesionDeLaTarjeta } from "@/components/agenda/estado-de-la-sesion";
import { Icon } from "@/components/ui/icon";
import { haptic } from "@/lib/ui/haptic";
import {
  accionDe,
  decidirAlSoltar,
  empiezaEnElBorde,
  pasaElUmbral,
  progresoDe,
  reconocer,
  seguirLaTarjeta,
  velocidadLateral,
  type AccionDelGesto,
} from "@/lib/ui/deslizar-la-sesion";

import styles from "./deslizar-la-sesion.module.css";

/** Tras un arrastre, el `click` que el navegador pueda mandar todavía no es un toque. */
const TRAGAR_CLICK_MS = 400;
/** Lo que tarda la vuelta con el muelle (≥ `--dur-base`), para limpiar el estilo. */
const LIMPIAR_MS = 400;
/** Las dos están siempre que hay gesto: una sesión pendiente tiene «Marcar hecho» y «Saltar». */
const LAS_DOS = { hecho: true, saltar: true } as const;
/** De dónde no arranca: lo que se escribe o se elige, y lo que pide quedarse fuera. */
const NO_ARRANCA = '[data-sin-gesto], input, textarea, select, [contenteditable="true"]';

const ESTILO: CSSProperties = { touchAction: "pan-y pinch-zoom" };

type Gesto = {
  id: number;
  x0: number;
  y0: number;
  fase: "esperando" | "horizontal";
  seguir: boolean;
  ancho: number;
  listo: boolean;
  muestras: { t: number; x: number }[];
};

function mueveMenos(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** El botón de la tarjeta que hace lo mismo que el gesto. */
function botonDe(raiz: HTMLElement, accion: AccionDelGesto): HTMLButtonElement | null {
  if (accion === "saltar") {
    return raiz.querySelector<HTMLButtonElement>('button[type="submit"][name="status"][value="skipped"]');
  }
  // «Marcar hecho» va en su propio <form> con el estado en un campo oculto.
  const campo = raiz.querySelector<HTMLInputElement>('input[type="hidden"][name="status"][value="completed"]');
  return campo?.form?.querySelector<HTMLButtonElement>('button[type="submit"]') ?? null;
}

export function DeslizarLaSesion({ children }: { children: ReactNode }) {
  const sesion = useSesionDeLaTarjeta();
  const activo = sesion.base === "planned" && sesion.estado === "planned" && !sesion.enVuelo;

  const tarjeta = useRef<HTMLDivElement>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const gesto = useRef<Gesto | null>(null);
  const tragarClickHasta = useRef(0);
  const limpieza = useRef(0);

  function pintar(dx: number, g: Gesto) {
    const capa = fondo.current;
    if (capa) {
      capa.dataset.visible = "";
      capa.dataset.lado = accionDe(dx);
      capa.style.setProperty("--progreso", progresoDe(dx, g.ancho).toFixed(3));
      if (g.listo) capa.dataset.listo = "";
      else delete capa.dataset.listo;
    }
    const el = tarjeta.current;
    if (g.seguir && el) {
      el.style.transition = "none";
      el.style.translate = `${seguirLaTarjeta(dx, g.ancho, LAS_DOS).toFixed(1)}px 0`;
    }
  }

  function volverASuSitio() {
    const el = tarjeta.current;
    const capa = fondo.current;
    if (el && el.style.translate) {
      el.style.transition = "translate var(--dur-base) var(--ease-spring)";
      el.style.translate = "";
    }
    // El fondo se funde mientras la tarjeta lo tapa; su color se queda hasta el final.
    if (capa) delete capa.dataset.visible;
    window.clearTimeout(limpieza.current);
    limpieza.current = window.setTimeout(() => {
      if (gesto.current) return;
      if (el) el.style.transition = "";
      if (capa) {
        delete capa.dataset.lado;
        delete capa.dataset.listo;
        capa.style.removeProperty("--progreso");
      }
    }, LIMPIAR_MS);
  }

  // UNA sola forma de árbol, con gesto o sin él: si cambiara (el fondo que
  // aparece y desaparece en otra posición), React volvería a montar la tarjeta
  // al marcarla y se perdería lo que tenga abierto (el check que se dibuja).
  return (
    <div
      className={styles.envoltorio}
      data-sin-gesto={activo ? "" : undefined}
      style={activo ? ESTILO : undefined}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        if (!activo || e.pointerType !== "touch" || !e.isPrimary) return;
        const destino = e.target as Element | null;
        // Los eventos de React suben también desde los portales (la hoja de
        // «Enviar al reloj»): lo que no está DENTRO en el DOM no cuenta.
        if (!destino || !e.currentTarget.contains(destino)) return;
        const fuera = destino.closest?.(NO_ARRANCA);
        if (fuera && fuera !== e.currentTarget) return;
        if (empiezaEnElBorde(e.clientX, window.innerWidth)) return;
        gesto.current = {
          id: e.pointerId,
          x0: e.clientX,
          y0: e.clientY,
          fase: "esperando",
          seguir: !mueveMenos(),
          ancho: e.currentTarget.getBoundingClientRect().width,
          listo: false,
          muestras: [{ t: e.timeStamp, x: e.clientX }],
        };
      }}
      onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current;
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x0;
        const dy = e.clientY - g.y0;

        if (g.fase === "esperando") {
          const r = reconocer(dx, dy);
          if (r === "esperando") return;
          if (r === "vertical") {
            gesto.current = null; // es scroll: del navegador
            return;
          }
          g.fase = "horizontal";
          window.clearTimeout(limpieza.current);
          if (!g.seguir) e.currentTarget.dataset.quieto = "";
          else delete e.currentTarget.dataset.quieto;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Sin captura el gesto sigue mientras el dedo esté encima.
          }
        }

        g.muestras.push({ t: e.timeStamp, x: e.clientX });
        if (g.muestras.length > 12) g.muestras.shift();
        const listo = pasaElUmbral(dx, g.ancho);
        if (listo && !g.listo) haptic("light");
        g.listo = listo;
        pintar(dx, g);
      }}
      onPointerUp={(e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current;
        if (!g || e.pointerId !== g.id) return;
        gesto.current = null;
        if (g.fase !== "horizontal") return;
        tragarClickHasta.current = performance.now() + TRAGAR_CLICK_MS;
        g.muestras.push({ t: e.timeStamp, x: e.clientX });
        const accion = decidirAlSoltar({
          dx: e.clientX - g.x0,
          dy: e.clientY - g.y0,
          ancho: g.ancho,
          velocidad: velocidadLateral(g.muestras),
          permitidas: LAS_DOS,
        });
        volverASuSitio();
        if (!accion) return;
        const boton = botonDe(e.currentTarget, accion);
        // El mismo botón, con sus mismas guardas: ocupado, no hace nada.
        if (boton && !boton.disabled) boton.click();
      }}
      onPointerCancel={(e: PointerEvent<HTMLDivElement>) => {
        const g = gesto.current;
        if (!g || e.pointerId !== g.id) return;
        gesto.current = null;
        if (g.fase === "horizontal") volverASuSitio();
      }}
      onClickCapture={(e: MouseEvent<HTMLDivElement>) => {
        // Solo los toques de verdad: el `click()` de arriba es nuestro.
        if (e.nativeEvent.isTrusted && performance.now() < tragarClickHasta.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* Siempre montado (y apagado en reposo): al marcar, la sesión deja de
          tener gesto en el acto, y el fondo tiene que seguir ahí mientras la
          tarjeta vuelve con el muelle. */}
      <div ref={fondo} className={styles.fondo} aria-hidden>
        <span className={styles.icono} data-para="hecho">
          <Icon name="hecho" className="size-6" strokeWidth={2.5} />
        </span>
        <span className={styles.icono} data-para="saltar">
          <SkipForward className="size-6" strokeWidth={2.25} />
        </span>
      </div>
      <div ref={tarjeta}>
        {children}
      </div>
    </div>
  );
}

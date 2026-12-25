/**
 * La entrada animada de una gráfica: la línea se destapa de izquierda a
 * derecha y el relleno, las rayas y los puntos aparecen detrás.
 *
 * LA REGLA: el dato se dibuja por defecto. En el CSS y en el HTML todo trazo
 * está entero y a la vista; esto es un añadido que se pone encima cuando se
 * sabe que va a correr. El 23-dic-2026 era al revés (la línea nacía oculta
 * por una animación CSS que rellenaba hacia atrás) y en un navegador que no
 * pintaba cuadros las gráficas se quedaban vacías: el reloj de las
 * animaciones solo avanza cuando el navegador pinta, y una página puede decir
 * `visibilityState: "visible"` con ese reloj parado en 0.
 *
 * Por eso la entrada solo arranca si:
 *  · no se pide movimiento reducido;
 *  · el reloj de las animaciones va al día (el navegador pintó hace un
 *    instante), y
 *  · quien llama la monta en el navegador, antes del primer pintado
 *    (`EntradaDeTrazos`): sobre un HTML que ya se ha visto entero, ocultar
 *    para volver a dibujar sería un parpadeo.
 *
 * Y aun arrancada tiene vigía, con temporizadores (que no dependen de pintar):
 * si a los 400 ms las animaciones no han avanzado, se sueltan; y al acabar su
 * tiempo se sueltan siempre. Soltado, el trazo vuelve a su estado por defecto,
 * que es estar dibujado.
 *
 * Van por la Web Animations API y sin `fill` hacia delante: al terminar no
 * queda nada puesto en el trazo.
 */

export type Entrada = "linea" | "relleno" | "rayas" | "punto";

type Paso = { fotogramas: Keyframe[]; retardo: number; duracion: number };

const APARECE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/**
 * El recorte lleva 8 px de margen para no morder el grosor del trazo. Con
 * rayas (`pathLength` + `stroke-dasharray`) la línea se quedaba a medias en
 * escritorio: Chrome mide las rayas de un trazo `non-scaling-stroke` en
 * píxeles de pantalla, y el SVG estirado es más largo que su viewBox.
 */
export const ENTRADAS: Record<Entrada, Paso> = {
  linea: { fotogramas: [{ clipPath: "inset(-8px 100% -8px 0)" }, { clipPath: "inset(-8px)" }], retardo: 150, duracion: 1200 },
  rayas: { fotogramas: APARECE, retardo: 500, duracion: 500 },
  relleno: { fotogramas: APARECE, retardo: 600, duracion: 600 },
  punto: { fotogramas: APARECE, retardo: 1100, duracion: 450 },
};

/** La curva de la casa, por si el trazo no hereda `--curva`. */
const CURVA = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Cuánto puede ir el reloj de las animaciones por detrás del de verdad y seguir «al día». */
export const RELOJ_AL_DIA_MS = 250;

/** Cuándo mira el vigía si las animaciones avanzan. */
export const VIGIA_MS = 400;

/** Lo que la entrada necesita del navegador; los tests lo sustituyen. */
export type Entorno = {
  ahora: () => number;
  /** `document.timeline.currentTime`: el reloj de las animaciones, que avanza al pintar. */
  reloj: () => number | null;
  movimientoReducido: () => boolean;
  curva: (raiz: Element) => string;
  despues: (hacer: () => void, ms: number) => unknown;
  olvidar: (cita: unknown) => void;
};

const NAVEGADOR: Entorno = {
  ahora: () => performance.now(),
  reloj: () => {
    const t = document.timeline?.currentTime;
    return typeof t === "number" ? t : null;
  },
  movimientoReducido: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  curva: (raiz) => getComputedStyle(raiz).getPropertyValue("--curva").trim(),
  despues: (hacer, ms) => setTimeout(hacer, ms),
  olvidar: (cita) => clearTimeout(cita as ReturnType<typeof setTimeout>),
};

/**
 * Anima la entrada de los trazos `[data-entrada]` de `raiz`. Devuelve cómo
 * deshacerla, o `undefined` si no arrancó (y entonces no ha tocado nada).
 */
export function animarEntrada(raiz: Element, entorno: Entorno = NAVEGADOR): (() => void) | undefined {
  if (entorno.movimientoReducido()) return undefined;
  const reloj = entorno.reloj();
  if (reloj == null || entorno.ahora() - reloj > RELOJ_AL_DIA_MS) return undefined;

  const curva = entorno.curva(raiz) || CURVA;
  const animaciones: Animation[] = [];
  const soltar = () => {
    for (const a of animaciones) {
      try {
        a.cancel();
      } catch {}
    }
  };

  let fin = 0;
  try {
    for (const trazo of raiz.querySelectorAll("[data-entrada]")) {
      const paso = ENTRADAS[trazo.getAttribute("data-entrada") as Entrada];
      if (!paso || typeof trazo.animate !== "function") continue;
      animaciones.push(trazo.animate(paso.fotogramas, { delay: paso.retardo, duration: paso.duracion, easing: curva, fill: "backwards" }));
      fin = Math.max(fin, paso.retardo + paso.duracion);
    }
  } catch {
    // Una curva que el navegador no entiende, por ejemplo: sin entrada, y el dato dibujado.
    soltar();
    return undefined;
  }
  if (animaciones.length === 0) return undefined;

  const vigia = entorno.despues(() => {
    if (animaciones.some((a) => a.playState !== "finished" && (Number(a.currentTime) || 0) < VIGIA_MS / 2)) soltar();
  }, VIGIA_MS);
  const cierre = entorno.despues(soltar, fin + 300);

  return () => {
    entorno.olvidar(vigia);
    entorno.olvidar(cierre);
    soltar();
  };
}

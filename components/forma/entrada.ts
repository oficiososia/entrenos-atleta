/**
 * La entrada animada de una gráfica o de un trozo de pantalla: la línea que
 * se destapa, el anillo que se dibuja, la barra que se llena, la fila que
 * llega.
 *
 * LA REGLA: el dato se dibuja por defecto. En el CSS y en el HTML todo está
 * entero y a la vista; la entrada es un añadido que se pone encima cuando se
 * sabe que va a correr. El 23-dic-2026 era al revés (la línea nacía oculta
 * por una animación CSS que rellenaba hacia atrás) y en un navegador que no
 * pintaba cuadros las gráficas se quedaban vacías: el reloj de las
 * animaciones solo avanza cuando el navegador pinta, y una página puede decir
 * `visibilityState: "visible"` con ese reloj parado en 0.
 *
 * Dos maneras de declarar una entrada, que pueden convivir bajo la misma raíz:
 *  · en la tabla `ENTRADAS`, para los trazos con `data-entrada="linea"`…: la
 *    pone este módulo con la Web Animations API, sin relleno hacia delante;
 *  · en el CSS de cada pantalla, bajo el atributo `data-entrada-viva` que este
 *    módulo pone en la raíz mientras la entrada vive:
 *    `[data-entrada-viva] .anilloTrazo { animation: … }`. Así la duración, la
 *    curva y el movimiento reducido siguen siendo cosa del CSS.
 *
 * La entrada solo arranca si:
 *  · el reloj de las animaciones va al día (el navegador pintó hace un
 *    instante);
 *  · ninguna de las animaciones que arrancan está en pausa, y
 *  · quien llama la monta en el navegador, antes del primer pintado
 *    (`EntradaDeTrazos`): sobre un HTML que ya se ha visto entero, ocultar
 *    para volver a dibujar sería un parpadeo.
 * Con movimiento reducido no se pone ninguna de la tabla; las del CSS las
 * decide el CSS (casi todas se quitan; alguna deja un fundido).
 *
 * Y aun arrancada tiene vigía, con temporizadores (que no dependen de pintar):
 * si a los 400 ms las animaciones no han avanzado, se sueltan; y al acabar su
 * tiempo se sueltan siempre. Soltar es cancelar las de la tabla y quitar el
 * atributo: todo vuelve a su estado por defecto, que es estar dibujado.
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

/** El atributo que lleva la raíz mientras su entrada vive. El CSS cuelga de él sus animaciones. */
export const ENTRADA_VIVA = "data-entrada-viva";

/** La curva de la casa, por si el trazo no hereda `--curva`. */
const CURVA = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Cuánto puede ir el reloj de las animaciones por detrás del de verdad y seguir «al día». */
export const RELOJ_AL_DIA_MS = 250;

/** Cuándo mira el vigía si las animaciones avanzan. */
export const VIGIA_MS = 400;

/** Cuánto después del final se suelta todo. */
const MARGEN_DEL_CIERRE_MS = 300;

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
 * Para quien no es una gráfica (la columna de una pantalla, una hoja): la misma
 * entrada con otro atributo y con su propio tiempo.
 */
export type OpcionesDeEntrada = {
  /** El atributo que lleva la raíz mientras la entrada vive. Por defecto, `data-entrada-viva`. */
  atributo?: string;
  /** El valor de ese atributo, si el CSS lo mira (`data-entrada="entra"`). Por defecto, vacío. */
  valor?: string;
  /** Cuánto vive el atributo, en ms. Por defecto, hasta que acaban las animaciones y un margen. */
  dura?: number;
};

/**
 * ¿Va al día el reloj de las animaciones? Si el navegador no está pintando
 * cuadros se queda atrás, y lo que espere a una animación (o a un
 * `IntersectionObserver`, que también llega con el pintado) esperaría siempre.
 */
export function relojAlDia(entorno: Pick<Entorno, "ahora" | "reloj"> = NAVEGADOR): boolean {
  const reloj = entorno.reloj();
  return reloj != null && entorno.ahora() - reloj <= RELOJ_AL_DIA_MS;
}

/** Cuándo acaba una animación, en ms desde que empezó; `null` si no acaba (un bucle) o no se sabe. */
function finDe(a: Animation): number | null {
  try {
    const fin = Number(a.effect?.getComputedTiming().endTime);
    return Number.isFinite(fin) ? fin : null;
  } catch {
    return null;
  }
}

/** Las animaciones (del CSS o de quien sea) que corren en la raíz y en lo de dentro. */
function animacionesDe(raiz: Element): Animation[] {
  if (typeof raiz.getAnimations !== "function") return [];
  try {
    return raiz.getAnimations({ subtree: true });
  } catch {
    return [];
  }
}

/**
 * Arranca la entrada de `raiz`: las animaciones de la tabla para sus trazos
 * `[data-entrada]` y las que el CSS cuelga de `data-entrada-viva`. Devuelve
 * cómo deshacerla, o `undefined` si no arrancó (y entonces no deja nada puesto).
 */
export function animarEntrada(
  raiz: Element,
  entorno: Entorno = NAVEGADOR,
  { atributo = ENTRADA_VIVA, valor = "", dura }: OpcionesDeEntrada = {},
): (() => void) | undefined {
  if (!relojAlDia(entorno)) return undefined;

  // Lo que ya corría dentro antes de empezar (la entrada de una gráfica de la
  // pantalla, un aviso en pausa) no es de esta entrada: ni la frena ni la alarga.
  const deAntes = new Set(animacionesDe(raiz));
  const propias: Animation[] = [];
  const soltar = () => {
    raiz.removeAttribute(atributo);
    for (const a of propias) {
      try {
        a.cancel();
      } catch {}
    }
  };

  raiz.setAttribute(atributo, valor);
  let fin = 0;
  if (!entorno.movimientoReducido()) {
    const curva = entorno.curva(raiz) || CURVA;
    try {
      for (const trazo of raiz.querySelectorAll("[data-entrada]")) {
        const paso = ENTRADAS[trazo.getAttribute("data-entrada") as Entrada];
        if (!paso || typeof trazo.animate !== "function") continue;
        propias.push(trazo.animate(paso.fotogramas, { delay: paso.retardo, duration: paso.duracion, easing: curva, fill: "backwards" }));
        fin = Math.max(fin, paso.retardo + paso.duracion);
      }
    } catch {
      // Una curva que el navegador no entiende, por ejemplo: sin entrada, y el dato dibujado.
      soltar();
      return undefined;
    }
  }

  // Las que ha puesto el CSS al ver el atributo. Los bucles (un esqueleto que brilla) no cuentan.
  const delCss = animacionesDe(raiz).filter((a) => !deAntes.has(a) && !propias.includes(a) && finDe(a) != null);
  const todas = [...propias, ...delCss];
  // Nada que animar, o algo en pausa (se quedaría en su primer fotograma): fuera, antes de pintar.
  if (todas.length === 0 || todas.some((a) => a.playState === "paused")) {
    soltar();
    return undefined;
  }
  for (const a of delCss) fin = Math.max(fin, finDe(a) ?? 0);

  // Una animación cancelada (su bloque se desmontó) no tapa nada: no cuenta como parada.
  const parada = (a: Animation) => a.playState !== "finished" && a.playState !== "idle" && (Number(a.currentTime) || 0) < VIGIA_MS / 2;
  const vigia = entorno.despues(() => {
    if (todas.some(parada)) soltar();
  }, VIGIA_MS);
  const cierre = entorno.despues(soltar, dura ?? fin + MARGEN_DEL_CIERRE_MS);

  return () => {
    entorno.olvidar(vigia);
    entorno.olvidar(cierre);
    soltar();
  };
}

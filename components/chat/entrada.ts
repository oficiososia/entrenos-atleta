/**
 * La entrada animada de lo que LLEGA a una conversación abierta: la burbuja
 * que acaba de salir o de entrar (el salto de la maqueta) y «Mensajes nuevos».
 *
 * LA REGLA DE LA CASA (`components/forma/entrada.ts`, 23-dic-2026): todo se
 * dibuja por defecto. En el CSS la burbuja y el aviso están enteros y a la
 * vista; esto es un añadido que se pone encima solo si va a correr. Antes era
 * una animación CSS que nacía en opacidad 0 y rellenaba hacia atrás: en un
 * navegador que no pinta cuadros (o con las animaciones en pausa) el mensaje
 * que acababas de mandar se quedaba invisible.
 *
 * Arranca solo si no se pide movimiento reducido, el reloj de las animaciones
 * va al día y no nace en pausa; lleva vigía con temporizadores (que no dependen de pintar) y no
 * deja nada puesto al acabar: sin `fill`, la pieza vuelve a su estado por
 * defecto, que es estar dibujada. Las mismas medidas que la entrada de las
 * gráficas (`RELOJ_AL_DIA_MS`, `VIGIA_MS`).
 *
 * Se usa como `ref` de la pieza: React la llama al montarla, antes del primer
 * pintado, y llama a lo que devuelve al desmontarla.
 */

import { RELOJ_AL_DIA_MS, VIGIA_MS, type Entorno } from "@/components/forma/entrada";

export type Llegada = "burbuja" | "aviso";

/** Lo que la llegada lee del CSS de la casa (`app/globals.css`), con su valor por si falta. */
const PASOS: Record<Llegada, { duracion: string; porDefectoMs: number; curva: string; conEscala: boolean }> = {
  burbuja: { duracion: "", porDefectoMs: 450, curva: "--ease-spring", conEscala: true },
  aviso: { duracion: "--dur-base", porDefectoMs: 220, curva: "--ease-out", conEscala: false },
};

const CURVA = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Lo que hace falta del navegador, además del `Entorno` de las gráficas; los tests lo sustituyen. */
export type EntornoDeLlegada = Omit<Entorno, "curva"> & {
  /** El valor de una variable CSS en la pieza (vacío si no existe). */
  variable: (pieza: Element, nombre: string) => string;
};

const NAVEGADOR: EntornoDeLlegada = {
  ahora: () => performance.now(),
  reloj: () => {
    const t = document.timeline?.currentTime;
    return typeof t === "number" ? t : null;
  },
  movimientoReducido: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  variable: (pieza, nombre) => getComputedStyle(pieza).getPropertyValue(nombre).trim(),
  despues: (hacer, ms) => setTimeout(hacer, ms),
  olvidar: (cita) => clearTimeout(cita as ReturnType<typeof setTimeout>),
};

/** «220ms» o «0.22s» en milisegundos. */
export function enMilisegundos(valor: string, porDefecto: number): number {
  const n = Number.parseFloat(valor);
  if (!Number.isFinite(n) || n <= 0) return porDefecto;
  return /ms\s*$/.test(valor) ? n : n * 1000;
}

/**
 * Anima la llegada de `pieza`. Devuelve cómo deshacerla, o `undefined` si no
 * arrancó (y entonces no ha tocado nada).
 */
export function animarLlegada(pieza: Element, cual: Llegada, entorno: EntornoDeLlegada = NAVEGADOR): (() => void) | undefined {
  if (typeof pieza.animate !== "function") return undefined;
  if (entorno.movimientoReducido()) return undefined;
  const reloj = entorno.reloj();
  if (reloj == null || entorno.ahora() - reloj > RELOJ_AL_DIA_MS) return undefined;

  const paso = PASOS[cual];
  const duracion = paso.duracion ? enMilisegundos(entorno.variable(pieza, paso.duracion), paso.porDefectoMs) : paso.porDefectoMs;
  const distancia = entorno.variable(pieza, "--mov-y") || "0px";
  const escala = paso.conEscala ? entorno.variable(pieza, "--mov-escala") || "1" : "1";

  let animacion: Animation;
  try {
    animacion = pieza.animate(
      [
        { opacity: 0, transform: `translateY(${distancia}) scale(${escala})` },
        { opacity: 1, transform: "none" },
      ],
      { duration: duracion, easing: entorno.variable(pieza, paso.curva) || CURVA },
    );
  } catch {
    // Una curva que el navegador no entiende: sin entrada, y la pieza dibujada.
    return undefined;
  }
  const soltar = () => {
    try {
      animacion.cancel();
    } catch {}
  };
  // En pausa se quedaría en su primer fotograma, que es no verse: fuera, antes de pintar.
  if (animacion.playState === "paused") {
    soltar();
    return undefined;
  }
  const mitad = Math.min(VIGIA_MS, duracion) / 2;
  const vigia = entorno.despues(() => {
    if (animacion.playState !== "finished" && (Number(animacion.currentTime) || 0) < mitad) soltar();
  }, VIGIA_MS);
  const cierre = entorno.despues(soltar, duracion + 300);

  return () => {
    entorno.olvidar(vigia);
    entorno.olvidar(cierre);
    soltar();
  };
}

/** `ref` de la burbuja que acaba de llegar o de salir. */
export function llegaLaBurbuja(pieza: HTMLElement | null) {
  return pieza ? animarLlegada(pieza, "burbuja") : undefined;
}

/** `ref` de «Mensajes nuevos». */
export function llegaElAviso(pieza: HTMLElement | null) {
  return pieza ? animarLlegada(pieza, "aviso") : undefined;
}

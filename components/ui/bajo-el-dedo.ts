/**
 * Lo que hay entre el dedo y el contenedor de un gesto VERTICAL: si algo no
 * quiere el gesto, si se está en la cabecera de una hoja, y si todo lo que
 * desplaza está arriba del todo. UNO para los dos gestos que bajan desde
 * arriba: cerrar una hoja (`use-arrastrar-para-cerrar.ts`) y tirar para
 * recargar (`use-tirar-para-recargar.ts`).
 *
 * `null` = el gesto no es nuestro: `[data-sin-gesto]`, un deslizador, el campo
 * que se está escribiendo (el dedo selecciona o mueve el cursor) o lo que pone
 * su propio `touch-action` sin `pan-y` (el mapa del recorrido).
 */
export function loQueHayBajoElDedo(
  destino: Element,
  contenedor: HTMLElement,
): { enLoAlto: boolean; cabecera: boolean } | null {
  let enLoAlto = contenedor.scrollTop <= 0;
  let cabecera = false;
  for (let el: Element | null = destino; el && el !== contenedor; el = el.parentElement) {
    if (el.matches('[data-sin-gesto], input[type="range"]')) return null;
    if (el === document.activeElement && el.matches("input, textarea, select, [contenteditable]")) return null;
    if (el.hasAttribute("data-hoja-cabecera")) cabecera = true;
    const estilo = getComputedStyle(el);
    const tacto = estilo.touchAction;
    if (tacto && tacto !== "auto" && tacto !== "manipulation" && !tacto.includes("pan-y")) return null;
    const desplaza = estilo.overflowY === "auto" || estilo.overflowY === "scroll";
    if (desplaza && el.scrollHeight > el.clientHeight && el.scrollTop > 0) enLoAlto = false;
  }
  return { enLoAlto, cabecera };
}

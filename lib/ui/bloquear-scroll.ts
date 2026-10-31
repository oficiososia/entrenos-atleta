/**
 * Bloquear el scroll de la página mientras hay una capa modal abierta (hoja
 * inferior, diálogo de confirmación, el de emparejar). UNO para la app: lo
 * llama `useBloquearScroll` (`components/ui/use-bloquear-scroll.ts`), que usan
 * `<Sheet>`, `<AlertDialog>` y `<PairModal>`.
 *
 * QUÉ SE BLOQUEA, y por qué no el área de scroll del shell. En la app el
 * documento NO desplaza: el shell mide `h-dvh` con `overflow: hidden`
 * (`components/layout/app-shell-wrapper.tsx`) y lo que se desplaza es su área
 * interior. Las capas no son descendientes de esa área en su cadena de
 * contenedores (la hoja se ancla al shell con `position: absolute`; los
 * diálogos van fijos o a la capa superior), así que ni la rueda ni el dedo
 * sobre el fondo encadenan hacia ella. Lo que SÍ se escapaba era el documento:
 * el rebote de iOS y el «tirar para recargar» de Chrome al arrastrar sobre el
 * fondo, y el scroll de verdad en las páginas sin shell. Eso es lo que se
 * para aquí:
 *  · `overscroll-behavior: none` en `<html>`: sin rebote ni recarga.
 *  · `overflow: hidden` en `<body>`, compensando el ancho de la barra de
 *    scroll del escritorio con `padding-right` para que nada salte de sitio.
 *  · Y si el documento SÍ desplaza, la técnica que aguanta en iOS Safari (donde
 *    `overflow: hidden` en el body no basta): fijar el body con
 *    `position: fixed; top: -scrollY` y, al soltar, devolver el scroll a donde
 *    estaba. Solo entonces: fijar un body que no desplaza no aporta nada y es
 *    lo que se lleva mal con el teclado de iOS.
 *
 * PILA: dos capas abiertas (el aviso de «Hoy» encima de otra hoja) bloquean
 * una vez y se desbloquea al cerrar la ÚLTIMA. Cada `bloquear()` devuelve su
 * propio `soltar`, que solo cuenta una vez aunque se llame dos.
 */

/** Aplica el bloqueo y devuelve cómo deshacerlo. */
export type AplicarBloqueo = () => () => void;

/** Bloquea y devuelve cómo soltar; `hay()` dice si queda alguna capa bloqueando. */
export type Bloqueo = (() => () => void) & { hay: () => boolean };

/** Una pila de bloqueos sobre `aplicar`: se aplica con el primero y se deshace con el último. */
export function crearBloqueo(aplicar: AplicarBloqueo): Bloqueo {
  let cuantos = 0;
  let deshacer: (() => void) | null = null;
  return Object.assign(function bloquear() {
    cuantos++;
    if (cuantos === 1) deshacer = aplicar();
    let soltado = false;
    return function soltar() {
      if (soltado) return;
      soltado = true;
      cuantos--;
      if (cuantos === 0) {
        const d = deshacer;
        deshacer = null;
        d?.();
      }
    };
  }, { hay: () => cuantos > 0 });
}

/** El bloqueo sobre el documento de verdad (ver la cabecera). */
function bloquearElDocumento(): () => void {
  const html = document.documentElement;
  const body = document.body;
  const y = window.scrollY;
  const barra = window.innerWidth - html.clientWidth;
  const desplaza = y > 0 || html.scrollHeight > html.clientHeight;

  const antes = {
    overscroll: html.style.overscrollBehavior,
    overflow: body.style.overflow,
    paddingRight: body.style.paddingRight,
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    right: body.style.right,
  };

  html.style.overscrollBehavior = "none";
  if (barra > 0) {
    const relleno = parseFloat(getComputedStyle(body).paddingRight) || 0;
    body.style.paddingRight = `${relleno + barra}px`;
  }
  body.style.overflow = "hidden";
  if (desplaza) {
    body.style.position = "fixed";
    body.style.top = `${-y}px`;
    body.style.left = "0";
    body.style.right = "0";
  }

  return () => {
    html.style.overscrollBehavior = antes.overscroll;
    body.style.overflow = antes.overflow;
    body.style.paddingRight = antes.paddingRight;
    body.style.position = antes.position;
    body.style.top = antes.top;
    body.style.left = antes.left;
    body.style.right = antes.right;
    if (desplaza) window.scrollTo({ top: y, behavior: "instant" });
  };
}

const bloquearDocumento = crearBloqueo(bloquearElDocumento);

/** Bloquea el scroll de la página; llama a lo que devuelve para soltarlo. En servidor no hace nada. */
export function bloquearScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  return bloquearDocumento();
}

/**
 * ¿Hay ahora mismo una capa modal abierta (hoja, diálogo)? Lo pregunta «tirar
 * para recargar» (`components/ui/use-tirar-para-recargar.ts`): con una capa
 * encima, el gesto no es suyo.
 */
export function scrollBloqueado(): boolean {
  return bloquearDocumento.hay();
}

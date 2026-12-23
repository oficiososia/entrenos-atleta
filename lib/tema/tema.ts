/**
 * EL TEMA DE LA APP (23-dic-2026): Sistema, Claro u Oscuro, elegido en
 * Ajustes › Apariencia.
 *
 * `app/globals.css` ya traía los dos modos (cada token, una vez, con
 * `light-dark()`) y el conmutador `<html data-theme="light|dark">`, pero nada
 * ponía el atributo: ningún atleta podía pasar a oscuro. Esto lo pone.
 *
 *  · La elección vive en una COOKIE (`tema`), no en la base: es de este
 *    dispositivo, como en iOS, y no necesita columna.
 *  · Quien la lee al cargar es un guion en línea en el `<head>`
 *    (`GUION_DEL_TEMA`, que pinta `app/layout.tsx`): corre antes del primer
 *    pintado, así que no hay destello del tema equivocado. Es el patrón de la
 *    guía de Next 16.4 (`02-guides/preventing-flash-before-hydration.md`,
 *    «Storing the theme in a cookie»): leer la cookie con `cookies()` en el
 *    layout raíz, con Cache Components, bloquearía TODAS las rutas que cuelgan
 *    de él (el acceso, el alta y las páginas legales dejarían de prerenderizarse).
 *  · El servidor sí la lee donde ya hay petición (`lib/tema/servidor.ts`):
 *    Ajustes, para decir «Sistema», «Claro» u «Oscuro» en la fila.
 *  · «Sistema» sigue a `prefers-color-scheme` y cambia en vivo
 *    (`components/tema/tema-vivo.tsx`). El guion la RESUELVE a `light` o
 *    `dark`: `globals.css` no cambia y sin JS la app sigue saliendo en claro.
 *  · Las barras del navegador (`<meta name="theme-color">`) van con el tema.
 *    Las dos de serie del layout raíz siguen al SISTEMA por su `media`; cuando
 *    la elección es a mano, se pone delante una propia (`data-tema-barra`) con
 *    el color elegido: el navegador usa la primera que casa. No se tocan las de
 *    Next: React, al hidratar, tomaba la cambiada por otra y la duplicaba.
 *  · Los controles nativos siguen al tema por `color-scheme`, que ya cuelga
 *    de `data-theme` en `globals.css`.
 */

export const TEMAS = ["sistema", "claro", "oscuro"] as const;
export type Tema = (typeof TEMAS)[number];

/** Lo que acaba pintándose: el valor de `data-theme`. */
export type Esquema = "light" | "dark";

export const TEMA_POR_DEFECTO: Tema = "sistema";
export const COOKIE_DEL_TEMA = "tema";
/** Un año: la cookie se renueva cada vez que se elige. */
const UN_ANO_S = 60 * 60 * 24 * 365;

/** El atributo de `<html>` que dice lo ELEGIDO (no lo resuelto): `data-tema`. */
export const ATRIBUTO_DEL_TEMA = "data-tema";

export const NOMBRE_DEL_TEMA: Record<Tema, string> = {
  sistema: "Sistema",
  claro: "Claro",
  oscuro: "Oscuro",
};

/** El color de las barras del navegador en cada esquema: el fondo de la app. */
export type ColoresDeBarra = Record<Esquema, string>;

export function esTema(valor: unknown): valor is Tema {
  return typeof valor === "string" && (TEMAS as readonly string[]).includes(valor);
}

/** El tema de una cabecera `Cookie` (o de `document.cookie`); sin cookie válida, Sistema. */
export function temaDeLaCookie(cookie: string | null | undefined): Tema {
  const m = /(?:^|;\s*)tema=([^;]*)/.exec(cookie ?? "");
  const valor = m ? decodeURIComponent(m[1]) : null;
  return esTema(valor) ? valor : TEMA_POR_DEFECTO;
}

/** A qué esquema se resuelve un tema, sabiendo si el sistema está en oscuro. */
export function esquemaDe(tema: Tema, sistemaOscuro: boolean): Esquema {
  if (tema === "sistema") return sistemaOscuro ? "dark" : "light";
  return tema === "oscuro" ? "dark" : "light";
}

/** La cookie que guarda la elección (para `document.cookie`). */
export function cookieDelTema(tema: Tema): string {
  return `${COOKIE_DEL_TEMA}=${tema}; path=/; max-age=${UN_ANO_S}; SameSite=Lax`;
}

const CONSULTA_OSCURO = "(prefers-color-scheme: dark)";

/** ¿Está el sistema en oscuro? En el servidor (o sin `matchMedia`), no. */
export function sistemaEnOscuro(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(CONSULTA_OSCURO).matches
    : false;
}

/** La `<meta>` propia de las barras, la de la elección a mano. */
const ATRIBUTO_DE_LA_BARRA = "data-tema-barra";

/**
 * Pone el tema en el documento: `data-theme` (lo resuelto), `data-tema` (lo
 * elegido) y el color de las barras. Solo en el navegador. Devuelve el esquema.
 */
export function ponerTema(tema: Tema, barras: ColoresDeBarra): Esquema {
  const esquema = esquemaDe(tema, sistemaEnOscuro());
  const html = document.documentElement;
  if (html.getAttribute("data-theme") !== esquema) html.setAttribute("data-theme", esquema);
  if (html.getAttribute(ATRIBUTO_DEL_TEMA) !== tema) html.setAttribute(ATRIBUTO_DEL_TEMA, tema);

  const propia = document.head.querySelector(`meta[${ATRIBUTO_DE_LA_BARRA}]`);
  if (tema === "sistema") {
    propia?.remove();
  } else {
    const meta = propia ?? document.createElement("meta");
    if (!propia) {
      meta.setAttribute("name", "theme-color");
      meta.setAttribute(ATRIBUTO_DE_LA_BARRA, "");
    }
    if (meta.getAttribute("content") !== barras[esquema]) meta.setAttribute("content", barras[esquema]);
    if (document.head.firstChild !== meta) document.head.insertBefore(meta, document.head.firstChild);
  }
  return esquema;
}

/** Avisa cuando el sistema cambia de claro a oscuro o al revés. Devuelve cómo dejar de escuchar. */
export function alCambiarElSistema(avisar: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const consulta = window.matchMedia(CONSULTA_OSCURO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

/**
 * El guion en línea del `<head>`: lo mismo que `ponerTema`, antes del primer
 * pintado y sin depender de nada (ni de React ni de este módulo). Los colores
 * se validan para que nada que no sea un color llegue al guion.
 */
export function guionDelTema(barras: ColoresDeBarra): string {
  const color = (c: string) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : "#000000");
  return (
    `(function(){try{var d=document,h=d.documentElement,` +
    `m=d.cookie.match(/(?:^|;\\s*)${COOKIE_DEL_TEMA}=(claro|oscuro)(?:;|$)/),` +
    `t=m?m[1]:"${TEMA_POR_DEFECTO}",` +
    `o=m?t==="oscuro":!!(window.matchMedia&&matchMedia("${CONSULTA_OSCURO}").matches);` +
    `h.setAttribute("data-theme",o?"dark":"light");h.setAttribute("${ATRIBUTO_DEL_TEMA}",t);` +
    `if(m){var e=d.createElement("meta");e.setAttribute("name","theme-color");e.setAttribute("${ATRIBUTO_DE_LA_BARRA}","");` +
    `e.setAttribute("content",o?"${color(barras.dark)}":"${color(barras.light)}");d.head.insertBefore(e,d.head.firstChild)}` +
    `}catch(e){}})()`
  );
}

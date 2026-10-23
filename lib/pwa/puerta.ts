/**
 * La PUERTA DE INSTALAR: al abrir la app en el navegador, lo primero es
 * instalarla. Se pinta en el servidor SIEMPRE y la enseña el CSS
 * (`@media (display-mode: browser)` en `app/globals.css`), así que no hay
 * parpadeo de la página de debajo mientras hidrata. La apaga el atributo
 * `data-sin-puerta` del `<html>`, que pone este script en línea ANTES de
 * pintar (`app/layout.tsx`) si el atleta ya eligió «Seguir en el navegador» o
 * si es un iOS antiguo que solo sabe decir `navigator.standalone`.
 *
 * El componente es `components/pwa/puerta-de-instalar.tsx`.
 */

/** Clave de `localStorage`: el atleta eligió seguir en el navegador en este dispositivo. */
export const CLAVE_EN_NAVEGADOR = "pwa:en-navegador";

/** Atributo del `<html>` que esconde la puerta. */
export const ATRIBUTO_SIN_PUERTA = "data-sin-puerta";

/** Se ejecuta antes de pintar; todo en try: sin almacenamiento, la puerta sale. */
export const SCRIPT_SIN_PUERTA = `try{if(localStorage.getItem(${JSON.stringify(CLAVE_EN_NAVEGADOR)})==="1"||navigator.standalone===true)document.documentElement.setAttribute(${JSON.stringify(ATRIBUTO_SIN_PUERTA)},"")}catch(e){}`;

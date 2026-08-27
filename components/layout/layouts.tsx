import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import styles from "./layouts.module.css";

/**
 * Las cuatro primitivas de composición del rediseño por ancho de pantalla.
 *
 * Son Server Components a propósito: no tienen estado, no leen la ruta, no
 * miden la ventana. Todo el comportamiento por ancho lo resuelve el CSS de
 * `layouts.module.css` con dos media queries. Marcarlas `"use client"` las
 * arrastraría al bundle del navegador —y con ellas a los árboles enteros que
 * envuelven— sin ganar absolutamente nada.
 *
 * Ese detalle importa más de lo que parece: NO hay `useMediaQuery` en ninguna
 * parte de este rediseño. Un componente que decide su maqueta en JS renderiza
 * primero la variante equivocada, parpadea al hidratar y se equivoca del todo
 * en el HTML del servidor. El ancho lo decide el navegador, que es quien lo
 * sabe.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * LAS CUATRO, EN UNA TABLA
 * ─────────────────────────────────────────────────────────────────────────
 *   <Page>       envuelve TODA ruta. 16px de aire en móvil, 24 en tablet,
 *                32 y tope de 1440px centrado en escritorio.
 *   <Deck>       baraja de tarjetas iguales. 1 · 2 · 3 columnas.
 *   <MainAside>  una pieza manda y otra acompaña. Apilado · apilado · 2fr/1fr.
 *   <Prose>      texto seguido y formularios. Tope de 68ch en escritorio.
 *
 * NINGUNA acepta un ancho por parámetro. Es la regla que hace que catorce
 * rutas escritas por manos distintas salgan como una sola app.
 *
 * `className` existe para lo que NO es ancho: separación respecto a lo de
 * arriba, un fondo, un `id`. Colar ahí un `max-w-*`, un `w-[…]`, un `px-*` o
 * un `container` es saltarse la regla por la puerta de atrás, y se nota
 * enseguida: la ruta deja de alinear con el título de la cabecera pegada, que
 * usa estas mismas medidas.
 */

interface LayoutProps {
  children: ReactNode;
  /**
   * Clases EXTRA. Para márgenes, fondos o identificadores — nunca para el
   * ancho ni para el relleno lateral. Ver el comentario de cabecera.
   */
  className?: string;
}

/**
 * `<Page>` — el lienzo de una ruta.
 *
 * Va en las catorce rutas, y sustituye al `<div className="mx-auto w-full
 * max-w-2xl px-4 py-6">` que hoy se repite diecisiete veces con dos anchos
 * distintos. A 390px pinta exactamente lo mismo que ese div; de 640 para
 * arriba es donde cambia la vida.
 *
 * ```tsx
 * export default async function Objetivos() {
 *   return (
 *     <Page>
 *       <h1 className="text-2xl font-semibold">Objetivos</h1>
 *       <Deck>{eventos.map((e) => <EventCard key={e.id} {...e} />)}</Deck>
 *     </Page>
 *   );
 * }
 * ```
 *
 * Lo que NO hace: no pinta cabecera (de eso se encarga el shell), no scrollea
 * (scrollea el shell), no se anida dentro de otro `<Page>` y no lleva fondo
 * propio.
 */
export function Page({ children, className }: LayoutProps) {
  return <div className={cn(styles.page, className)}>{children}</div>;
}

/**
 * `<Deck>` — una baraja de tarjetas iguales, a 1 · 2 · 3 columnas.
 *
 * Cada hijo directo es una casilla de la rejilla, así que la lista se pasa
 * como hijos sueltos y no envuelta en otro div — un envoltorio intermedio
 * colapsaría las N tarjetas en UNA sola casilla y la rejilla no serviría de
 * nada.
 *
 * ```tsx
 * <Deck>
 *   {actividades.map((a) => <ActivityCard key={a.id} actividad={a} />)}
 * </Deck>
 * ```
 *
 * Es además el sitio donde una gráfica está a salvo: sus columnas nunca pasan
 * de ~443px, muy por debajo del techo de 760px.
 *
 * Lo que NO hace: no ordena, no pagina, no decide el número de columnas por
 * parámetro y no sirve para piezas de tamaños dispares — para eso está
 * `<MainAside>`.
 */
export function Deck({ children, className }: LayoutProps) {
  return <div className={cn(styles.deck, className)}>{children}</div>;
}

interface MainAsideProps extends LayoutProps {
  /**
   * La pieza que ACOMPAÑA. Va en la columna estrecha (1fr) a partir de
   * 1024px y DEBAJO de la principal por debajo de eso.
   *
   * Es un prop y no el segundo hijo a propósito: con dos hijos sueltos, un
   * `{condicion && <X/>}` que resulte falso deja un solo hijo y la rejilla se
   * descuadra sin que nada avise. Aquí el compilador lo exige.
   *
   * Y es OBLIGATORIO: un `<MainAside>` sin acompañante es un div. Si la pieza
   * de al lado puede no existir, la ruta elige entre `<MainAside>` y el flujo
   * normal; no pasa `aside={null}`.
   */
  aside: ReactNode;
}

/**
 * `<MainAside>` — una pieza manda (2fr) y otra acompaña (1fr).
 *
 * ```tsx
 * <MainAside aside={<FichaDeDatos actividad={a} />}>
 *   <MapaDeLaActividad actividad={a} />
 * </MainAside>
 * ```
 *
 * En móvil y tablet se apila, y la principal va PRIMERA — el orden del DOM es
 * el orden de lectura, y quien abre el detalle de una actividad en el móvil
 * viene a ver la actividad, no su ficha.
 *
 * OJO con las gráficas: a diferencia de `<Deck>`, la columna principal SÍ
 * puede pasarse del techo de 760px (901px a 1920px de ventana). Una gráfica
 * ahí dentro necesita además su `max-width: var(--layout-chart-max)`.
 *
 * Lo que NO hace: no invierte el orden (el acompañante nunca va a la
 * izquierda), no cambia la proporción por parámetro y no anida.
 */
export function MainAside({ children, aside, className }: MainAsideProps) {
  return (
    <div className={cn(styles.mainAside, className)}>
      <div>{children}</div>
      <div>{aside}</div>
    </div>
  );
}

/**
 * `<Prose>` — texto seguido y formularios, con tope de medida de lectura.
 *
 * ```tsx
 * <Page>
 *   <Prose>
 *     <h1>Privacidad</h1>
 *     <p>Tus datos de entrenamiento…</p>
 *   </Prose>
 * </Page>
 * ```
 *
 * La regla que cumple: ninguna línea por encima de 90 caracteres. Si una
 * pantalla es texto seguido, va aquí dentro; sin excepciones.
 *
 * Lo que NO hace: no se centra (vive dentro de `<Page>`, que ya lo está, y
 * deja libre lo que queda a su derecha), no da estilos tipográficos —nada de
 * un `prose` a la Tailwind Typography— y no acota nada por debajo de 1024px.
 */
export function Prose({ children, className }: LayoutProps) {
  return <div className={cn(styles.prose, className)}>{children}</div>;
}

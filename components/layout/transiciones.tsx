/// <reference types="react/canary" />
/**
 * Transiciones entre pantallas (fase 3 del movimiento) — el ÚNICO sitio que
 * importa `ViewTransition` de React y que nombra los tipos de navegación.
 *
 * Qué hay aquí y quién lo usa:
 *
 *  · Los TIPOS de navegación que llevan los `<Link transitionTypes>`:
 *    `IR_AL_DETALLE` (entrar en una sesión, un día, una actividad o una
 *    subpantalla de Ajustes), `VOLVER` (los «‹ Calendario», «‹ Ajustes»,
 *    «Volver») y `CAMBIAR_DE_PESTANA` (la barra de pestañas y la lateral).
 *  · `<Pantalla>`: envuelve el contenido de CADA `page.tsx` y `loading.tsx` del
 *    grupo (app). Traduce el tipo de la navegación a una clase de transición
 *    (`app/globals.css`, «TRANSICIONES ENTRE PANTALLAS»): el detalle entra
 *    desde la derecha y la vieja se aparta a la izquierda; al volver, al revés;
 *    entre pestañas y sin tipo (el botón atrás del navegador, un
 *    `router.push`), un fundido. Va en la página y no en el layout porque los
 *    layouts persisten: ahí nunca hay entrada ni salida (la guía de Next,
 *    `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`).
 *  · `<Compartido>`: el mismo objeto en dos pantallas (la sesión de «Hoy» y su
 *    tarjeta en el día; la tarjeta de una actividad y la cabecera de su
 *    detalle). Solo se forma la pareja si el destino se pinta en el MISMO
 *    commit que la navegación (precargado o en caché); si antes sale su
 *    esqueleto, no hay pareja y la pantalla hace su transición normal.
 *  · `<Revelado>` y `<EsqueletoSaliente>`: un `<Suspense>` cuyo esqueleto se
 *    va con un fundido y cuyo contenido llega con otro, en vez de cambiar de
 *    golpe (el patrón «Suspense reveals» de la guía).
 *  · `<CambioDeContenido>` (fase 4): lo que cambia DENTRO de una pantalla —el
 *    día de «Hoy», la semana o el mes del Calendario— con un fundido cruzado
 *    y un paso corto en la dirección del cambio (tipos `DIA_*` y
 *    `PERIODO_*`), sin mover la pantalla entera.
 *
 * ── LOS TIPOS DE `ViewTransition` ───────────────────────────────────────────
 * `ViewTransition` existe en el React que trae Next (`next/dist/compiled/react`,
 * el que usa la app de verdad) pero NO en el `react@19.2` estable de
 * `node_modules`, que es el que cargan los tests de Vitest. Por eso:
 *  1. Los tipos salen de `@types/react/canary` con la referencia de la primera
 *     línea (basta una vez en el proyecto; aquí, junto al único que la usa).
 *  2. En tiempo de ejecución, si no está (los tests que pintan una página con
 *     `renderToStaticMarkup`), se pinta solo el contenido: sin transición, que
 *     es exactamente lo que haría un navegador sin la API.
 *
 * Con `prefers-reduced-motion` no se toca nada aquí: las distancias de las
 * animaciones son las `--mov-*` de `globals.css`, que valen 0 y dejan cada
 * transición en un fundido.
 */
import {
  Suspense,
  ViewTransition as ViewTransitionDeReact,
  type ComponentProps,
  type ReactNode,
} from "react";

type PropsDeViewTransition = ComponentProps<typeof ViewTransitionDeReact>;

/** Sin la API en este React (tests): el contenido tal cual. */
function SinTransicion({ children }: PropsDeViewTransition) {
  return <>{children}</>;
}

const VT: typeof ViewTransitionDeReact =
  (ViewTransitionDeReact as typeof ViewTransitionDeReact | undefined) ??
  (SinTransicion as unknown as typeof ViewTransitionDeReact);

/* ───────────────────────────────────────────── Tipos de navegación (Link) */

/**
 * Entrar en un detalle. Para `<Link transitionTypes>`: no se muta (es un array
 * porque así lo pide `Link`).
 */
export const IR_AL_DETALLE: string[] = ["nav-adelante"];
/** Volver del detalle a la lista de la que cuelga. */
export const VOLVER: string[] = ["nav-atras"];
/** Cambiar de pestaña (barra inferior y barra lateral): solo fundido. */
export const CAMBIAR_DE_PESTANA: string[] = ["nav-pestana"];

/*
 * Cambiar lo que se ve DENTRO de la misma pantalla, con dirección (fase 4).
 * No son navegaciones de pantalla: `<Pantalla>` no los conoce y no se mueve
 * (con `default="none"` se queda quieta en esas actualizaciones); los recoge
 * `<CambioDeContenido>`.
 */
/** «Hoy»: a un día posterior de la tira (tocándolo, deslizando, «Volver a hoy»). */
export const DIA_SIGUIENTE: string[] = ["dia-siguiente"];
/** «Hoy»: a un día anterior de la tira. */
export const DIA_ANTERIOR: string[] = ["dia-anterior"];
/** Calendario: la semana o el mes siguiente (la flecha o el gesto). */
export const PERIODO_SIGUIENTE: string[] = ["periodo-siguiente"];
/** Calendario: la semana o el mes anterior. */
export const PERIODO_ANTERIOR: string[] = ["periodo-anterior"];

/* Tipo de navegación → clase de transición. Las clases viven en globals.css. */
const SALIDA = {
  "nav-adelante": "adelante-sale",
  "nav-atras": "atras-sale",
  "nav-pestana": "fundido",
  default: "fundido",
};

const ENTRADA = {
  "nav-adelante": "adelante-entra",
  "nav-atras": "atras-entra",
  "nav-pestana": "fundido",
  default: "fundido",
};

/**
 * Entrada de una pantalla con `<EntradaEscalonada>`: el fundido lo ponen sus
 * bloques, uno detrás de otro. La vista solo DESLIZA (sin fundido propio) al
 * ir y volver, y no hace nada entre pestañas ni sin tipo: si los dos
 * fundieran a la vez, la entrada se vería doble.
 */
const ENTRADA_ESCALONADA = {
  "nav-adelante": "adelante-entra",
  "nav-atras": "atras-entra",
  default: "none",
};

/**
 * La pantalla entera, dentro de su `page.tsx` o `loading.tsx`. El contenido
 * tiene que ser UN elemento con caja (el `<Page>` de siempre): la transición se
 * le pone a sus hijos DOM directos, y uno con `display: contents` no se puede
 * capturar.
 *
 * `entrada="escalonada"` en las pantallas cuyos bloques entran con
 * `<EntradaEscalonada>` (ver `ENTRADA_ESCALONADA`).
 */
export function Pantalla({
  children,
  entrada = "fundido",
}: {
  children: ReactNode;
  entrada?: "fundido" | "escalonada";
}) {
  return (
    <VT
      enter={entrada === "escalonada" ? ENTRADA_ESCALONADA : ENTRADA}
      exit={SALIDA}
      // Nada en las actualizaciones: un `router.refresh()`, una revalidación o
      // un `?day=` dentro de la misma pantalla no se animan desde aquí.
      default="none"
    >
      {children}
    </VT>
  );
}

/**
 * El mismo objeto en dos pantallas. `nombre` tiene que ser único en la
 * pantalla (`sesion-<id>`, `actividad-<id>`): dos iguales a la vez y el
 * navegador se salta la transición entera. `default="none"` para que no se
 * anime en cualquier otra transición, y `share` explícito porque con
 * `default="none"` y sin él la pareja dejaría de animarse (la guía).
 */
export function Compartido({
  nombre,
  seAbre = false,
  children,
}: {
  nombre: string;
  /** Un botón que se abre en una caja más grande: la caja recorta lo que aún no cabe. */
  seAbre?: boolean;
  children: ReactNode;
}) {
  return (
    <VT name={nombre} share={seAbre ? "compartido se-abre" : "compartido"} default="none">
      {children}
    </VT>
  );
}

/**
 * Los nombres de los elementos compartidos, en UN sitio (estilo iPhone,
 * 20-dic-2026), para que las dos puntas de cada pareja no se desalineen:
 *  · `sesion`: la sesión de «Hoy» y la ficha del día en el Calendario → su
 *    ficha (`components/detalle-sesion/ficha-de-sesion.tsx`).
 *  · `ejercicio`: preparado para la fuerza guiada (sesión `fuerza-movil`, otra
 *    rama): el ejercicio de la lista → la serie en curso. Basta envolver las dos
 *    puntas en `<Compartido nombre={nombreCompartido.ejercicio(itemId)}>`.
 *  · `ruta`, `segmento`, `carrera`, `informe` (27-dic-2026): el nombre de la
 *    fila → el título de su pantalla. `carrera` lleva el id de la carrera del
 *    objetivo o, si se elige del catálogo, el de su ficha.
 *  · `prepararCarrera`: el botón de Objetivos → la cabecera de esa pantalla.
 *  · `analisis`: la fila de «Más análisis» → el título grande de su detalle.
 */
export const nombreCompartido = {
  sesion: (id: string) => `sesion-${id}`,
  actividad: (id: string | number) => `actividad-${id}`,
  ejercicio: (itemId: string) => `ejercicio-${itemId}`,
  ruta: (id: string) => `ruta-${id}`,
  segmento: (id: string) => `segmento-${id}`,
  carrera: (id: string) => `carrera-${id}`,
  informe: (id: string) => `informe-${id}`,
  prepararCarrera: "preparar-carrera",
  analisis: (id: string) => `analitica-${id}`,
};

/* Tipo → clase de `<CambioDeContenido>`. Las clases viven en globals.css. */
const CAMBIO = {
  "dia-siguiente": "contenido-siguiente",
  "periodo-siguiente": "contenido-siguiente",
  "dia-anterior": "contenido-anterior",
  "periodo-anterior": "contenido-anterior",
  // Sin dirección (el selector Semana · Mes, el botón atrás del navegador):
  // mismo sitio, otro contenido; un fundido corto.
  default: "contenido-fundido",
};

/**
 * Lo que cambia dentro de la misma pantalla al cambiar `clave` (el día de
 * «Hoy», la semana o el mes del Calendario): lo viejo se va y lo nuevo llega
 * con un fundido cruzado y un paso corto (`--mov-contenido`) en la dirección
 * del cambio —a un día o periodo posterior, lo nuevo entra por la derecha—, y
 * sin tipo, solo el fundido. Es el «Crossfade content within the same route»
 * de la guía de Next.
 *
 *  · `key={clave}` hace que React trate lo viejo y lo nuevo como una salida y
 *    una entrada; el `nombre` común las EMPAREJA, y entonces manda `share`
 *    (el grupo además pasa del alto viejo al nuevo).
 *  · `enter`/`exit` en "none": solo se anima la pareja. Así no se suma a la
 *    entrada de la pantalla ni al revelado de un `<Suspense>` que la contenga.
 *  · `default="none"`: una actualización con la misma clave (un
 *    `router.refresh()`, marcar hecho) no se anima.
 *  · `nombre`, único en la pantalla (dos iguales y el navegador se salta la
 *    transición entera).
 *  · El hijo, UN elemento con caja (se le pone el nombre a él).
 */
export function CambioDeContenido({
  clave,
  nombre,
  children,
}: {
  clave: string;
  nombre: string;
  children: ReactNode;
}) {
  return (
    <VT key={clave} name={nombre} share={CAMBIO} enter="none" exit="none" default="none">
      {children}
    </VT>
  );
}

/** El esqueleto de un `<Suspense>`, que al llegar el contenido se va fundiéndose. */
export function EsqueletoSaliente({ children }: { children: ReactNode }) {
  return (
    <VT exit="fundido" default="none">
      {children}
    </VT>
  );
}

/**
 * Un bloque que llega después que la pantalla: el esqueleto se va con un
 * fundido rápido y el contenido llega justo detrás, fundiéndose y subiendo un
 * poco (`revela`, `--mov-y`; con reduced-motion, solo el fundido). Así una
 * gráfica aparece entera cuando ya tiene sus datos, nunca vacía primero.
 *
 * Los dos van dentro de un `display: contents`: no cambia la maqueta, y saca
 * al bloque de `<EntradaEscalonada>` (un elemento sin caja no se anima), que
 * si no lo fundiría por segunda vez al llegar dentro de su ventana.
 */
export function Revelado({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="contents">
          <EsqueletoSaliente>{fallback}</EsqueletoSaliente>
        </div>
      }
    >
      <div className="contents">
        <VT enter="revela" default="none">
          {children}
        </VT>
      </div>
    </Suspense>
  );
}

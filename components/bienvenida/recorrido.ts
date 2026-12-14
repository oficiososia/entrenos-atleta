/**
 * EL RECORRIDO — los pasos del tutorial, en orden. Cada paso abre una pantalla
 * de verdad y señala un elemento suyo, marcado en el código con
 * `data-tour="<ancla>"`. Lo pinta `tutorial.tsx`.
 *
 * Cada paso pone su `data-tour` en el elemento que quiere enseñar.
 * `recorrido.test.ts` comprueba que cada ancla existe en el
 * código: si alguien la quita al tocar una pantalla, el test lo dice antes de
 * que el atleta vea un globo apuntando a nada.
 *
 * Si el ancla no está en pantalla (hoy no hay entreno, o la pantalla de
 * error no lleva el chat), el globo sale igual, sin foco, o el paso se salta
 * (`siNoEsta`): el recorrido nunca se atasca. Por eso cada texto se entiende
 * también sin ver el elemento.
 *
 * La app tutea al atleta. Dos líneas por paso como mucho.
 *
 * CUATRO PASOS, todos en «Hoy» (QA 14-dic, hallazgo 1): eran diez, por todas
 * las pantallas, y tapaban la sesión que el atleta venía a ver. Quedan los
 * imprescindibles: dónde está la sesión, cómo apuntar cómo fue, dónde está el
 * calendario y dónde el chat. Lo demás (el reloj, la semana, Analítica,
 * Ajustes, Dónde entrenar) lo cuenta la guía (`lib/ayuda/guia.ts`, su
 * `entrada`), que se abre desde el último paso. Antes de AÑADIR un paso,
 * piensa si no va mejor en la guía: el recorrido se queda corto a propósito.
 */

import type { ClaveDeTermino } from "@/lib/ayuda/glosario";

export interface PasoDelRecorrido {
  /** La pantalla a la que lleva. */
  ruta: string;
  /** El `data-tour` del elemento que señala. */
  ancla: string;
  /**
   * Sin el elemento en pantalla: `explicar` (por defecto) saca el globo igual,
   * sin foco; `saltar` pasa al siguiente, para lo que solo existe a veces (el
   * botón del reloj o el resumen de la semana de quien aún no ha empezado).
   */
  siNoEsta?: "explicar" | "saltar";
  titulo: string;
  texto: string;
  /** Una sigla del paso, explicada debajo con el glosario (`lib/ayuda/glosario.ts`). */
  termino?: ClaveDeTermino;
  /** Un enlace en el globo, que cierra el recorrido y lleva allí (la guía, en el último). */
  enlace?: { href: string; texto: string };
}

export const RECORRIDO: readonly PasoDelRecorrido[] = [
  {
    ruta: "/",
    ancla: "hoy-entreno",
    titulo: "Tu entreno de hoy",
    texto: "Lo que toca hoy, lo primero al abrir la app. «Ver la sesión» la abre entera.",
  },
  {
    ruta: "/",
    ancla: "hoy-como-fue",
    titulo: "Al acabar, cuéntalo",
    texto: "Márcala hecha y, en «Añadir cómo fue», apunta lo que te costó. Tu entrenador lo lee.",
  },
  {
    ruta: "/",
    ancla: "nav-calendario",
    titulo: "Calendario",
    texto: "Tu semana y tu mes, día a día. Los colores dicen cómo cumpliste cada entreno.",
  },
  {
    ruta: "/",
    ancla: "hoy-chat",
    titulo: "Habla con tu entrenador",
    texto: "Aquí le escribes: dudas o molestias. Este recorrido se repite desde Ajustes.",
    // La guía de Nexo (`app/(app)/ayuda`, plan de intuitividad 14-nov).
    enlace: { href: "/ayuda", texto: "Abrir la guía" },
  },
];

/** El selector de un ancla. */
export const selectorDe = (ancla: string) => `[data-tour="${ancla}"]`;

/**
 * EL RECORRIDO — los pasos del tutorial, en orden. Cada paso abre una pantalla
 * de verdad y señala un elemento suyo, marcado en el código con
 * `data-tour="<ancla>"`. Lo pinta `tutorial.tsx`.
 *
 * Se AMPLÍA conforme se programa (decisión del dueño, 25-oct-2026): una
 * pantalla nueva añade aquí su paso y pone su `data-tour` en el elemento que
 * quiere enseñar. `recorrido.test.ts` comprueba que cada ancla existe en el
 * código: si alguien la quita al tocar una pantalla, el test lo dice antes de
 * que el atleta vea un globo apuntando a nada.
 *
 * Si el ancla no está en pantalla (el plan aún no ha empezado, no hay nada que
 * mandar al reloj), el globo sale igual, sin foco, o el paso se salta
 * (`siNoEsta`): el recorrido nunca se atasca. Por eso cada texto se entiende
 * también sin ver el elemento.
 *
 * La app tutea al atleta. Dos líneas por paso como mucho.
 *
 * Los tres pasos de «Ajustes» se llamaban `perfil-*` y abrían `/perfil` hasta
 * el 28-oct-2026, cuando Perfil y Ajustes se unieron en una sola pantalla. Ese
 * día también el calendario pasó a abrirse en la vista Semana, y en «Hoy» el
 * reloj y la semana pasaron a ser accesos (botones) bajo la sesión.
 */

import type { ClaveDeTermino } from "@/lib/ayuda/glosario";
import type { EstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico";
import { textosDelReloj } from "@/lib/intervals-icu/textos-del-reloj";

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
    texto: "Lo que toca hoy, lo primero al abrir la app. «Ver la sesión» la abre entera; márcala hecha al acabar.",
  },
  {
    ruta: "/",
    ancla: "hoy-reloj",
    siNoEsta: "saltar",
    ...textosDelReloj(true).tutorialHoy,
  },
  {
    ruta: "/",
    // «Hoy» nuevo (23-dic-2026): la tira de la semana dejó la pantalla; el
    // paso enseña «Tu forma», que es lo que ahora cuenta cómo vas.
    ancla: "hoy-forma",
    siNoEsta: "saltar",
    titulo: "Cómo vas",
    texto: "Seis semanas de lo entrenado frente a la fatiga, y si hoy llegas fresco o con carga.",
    termino: "ctl",
  },
  {
    ruta: "/calendario",
    ancla: "calendario-semana-actual",
    titulo: "Calendario",
    texto: "Tu semana, día a día; en Mes, el mes entero. Los colores dicen cómo cumpliste cada entreno.",
  },
  {
    ruta: "/analitica",
    ancla: "analitica-zonas",
    titulo: "Analítica",
    texto: "Tu forma, tu carga, el tiempo en cada zona y tus mejores marcas.",
    termino: "forma",
  },
  {
    ruta: "/coach",
    ancla: "coach-escribir",
    titulo: "Habla con tu entrenador",
    texto: "Escríbele aquí: dudas, molestias o cómo te ha ido.",
  },
  {
    ruta: "/ajustes",
    ancla: "ajustes-plan",
    titulo: "Lo que tu entrenador necesita saber",
    texto: "Tu disponibilidad, tus zonas y tus objetivos. Lo que falte sale en ámbar.",
  },
  {
    ruta: "/ajustes",
    ancla: "ajustes-donde-entrenar",
    titulo: "Dónde entrenar",
    texto: "Rutas y tramos para tus series, y piscinas, pistas y gimnasios cerca.",
  },
  {
    ruta: "/ajustes",
    ancla: "ajustes-integraciones",
    ...textosDelReloj(true).tutorialAjustes,
  },
  {
    ruta: "/ajustes",
    ancla: "ajustes-tutorial",
    titulo: "Ya está",
    texto: "Repite el recorrido cuando quieras desde Ajustes. Y la guía te explica cada pantalla y cada palabra.",
    // La guía de Nexo (`app/(app)/ayuda`, plan de intuitividad 14-nov).
    enlace: { href: "/ayuda", texto: "Abrir la guía" },
  },
];

/**
 * El recorrido según el reloj (`lib/intervals-icu/reloj-automatico.ts`).
 * `RECORRIDO` es el de siempre, con el reloj automático; sin él, el paso de
 * «Hoy» señala «Descargar para mi reloj» (el mismo ancla, `hoy-reloj`) y el
 * de Integraciones no promete que nada llegue solo.
 */
export function recorridoSegun(reloj: EstadoDelReloj): readonly PasoDelRecorrido[] {
  return RECORRIDO.map((p) =>
    p.ancla === "hoy-reloj"
      ? { ...p, ...textosDelReloj(reloj.automatico).tutorialHoy }
      : p.ancla === "ajustes-integraciones"
        ? { ...p, ...textosDelReloj(reloj.conectable).tutorialAjustes }
        : p,
  );
}

/** El selector de un ancla. */
export const selectorDe = (ancla: string) => `[data-tour="${ancla}"]`;

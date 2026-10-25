/**
 * Las imágenes del asistente de «Integraciones»: qué pantalla de fuera se le
 * enseña al atleta en cada paso, con qué texto alternativo y con qué línea
 * debajo. PURO (sin red, sin BD, sin navegador). Lo pinta
 * `components/integraciones/tutorial.tsx`, dentro de `asistente.tsx`.
 *
 * Lo pidió el entrenador el 25-oct: «poner capturas de pantalla con lo que
 * tiene que clicar; en Garmin, que no hace falta subir nada histórico, pero sí
 * que active actividades y planned workouts». El primer atleta enlazó Garmin
 * solo para actividades y dudó si subir el histórico.
 *
 * ILUSTRACIÓN PROPIA, NO CAPTURA: no tenemos cuenta en intervals.icu ni en
 * Garmin Connect, así que cada pantalla es un dibujo simplificado (SVG) con lo
 * que hay que tocar resaltado y numerado. Solo se escribe el texto de la
 * pantalla real que está COMPROBADO en fuente primaria:
 *  - «Settings» y «Upload planned workouts»: foro de intervals.icu, hilos
 *    1521 (Garmin) y 9560 (Suunto), del autor.
 *  - «Athletes» y «Add Coach»: hilo 1092, del autor.
 * Lo que no está comprobado (el texto del botón de conectar, los nombres de
 * los permisos de Garmin, el formulario de alta) se dibuja como barra gris o
 * con palabras nuestras en castellano, nunca como si fuera su etiqueta.
 *
 * CAPTURAS REALES SIN TOCAR CÓDIGO: si el entrenador nos pasa una captura,
 * se deja en `public/tutorial/<pantalla>.png` (o .webp / .jpg) con el id de
 * `PantallaId` como nombre, y sustituye a la ilustración en el siguiente
 * despliegue. `next.config.ts` lee esa carpeta al compilar y la pasa en
 * `NEXT_PUBLIC_TUTORIAL_CAPTURAS`; `capturaReal` la consulta.
 */

import type { PasoId } from "./pasos";

/** Una pantalla de fuera. También es el nombre de su captura real opcional. */
export type PantallaId =
  | "icu-cuenta"
  | "icu-reloj"
  | "garmin-permisos"
  | "icu-subir"
  | "icu-entrenador";

export interface Pantalla {
  id: PantallaId;
  /** Texto alternativo: qué se ve y qué está resaltado. */
  alt: string;
  /** Una línea debajo de la imagen. */
  pie: string;
  /** El primer número de los resaltados (para seguir la cuenta entre pantallas de un paso). */
  desde: number;
}

const PIE_HISTORIAL =
  "No hace falta traer tu historial: si te ofrece descargar datos antiguos, sáltatelo.";

export function pantallasDelPaso(id: PasoId): Pantalla[] {
  switch (id) {
    case "icu-cuenta":
      return [
        {
          id: "icu-cuenta",
          alt: "Página de alta de intervals.icu: escribe tu correo y tu contraseña (1) y pulsa el botón de registrarte (2).",
          pie: "Es gratis; no hace falta ninguna suscripción.",
          desde: 1,
        },
      ];
    case "icu-reloj":
      return [
        {
          id: "icu-reloj",
          alt: "Ajustes de intervals.icu (Settings), con un apartado por marca: Garmin, COROS, Wahoo y Suunto. Resaltado (1) el botón de conectar del apartado Garmin.",
          pie: PIE_HISTORIAL,
          desde: 1,
        },
        {
          id: "garmin-permisos",
          alt: "Pantalla de permisos de Garmin Connect con dos permisos activados y resaltados (2): actividades y entrenos. Resaltado (3) el botón de aceptar.",
          pie: "Con Garmin, deja activados los dos permisos: actividades y entrenos.",
          desde: 2,
        },
      ];
    case "icu-subir":
      return [
        {
          id: "icu-subir",
          alt: "Ajustes de intervals.icu, apartado Garmin. Resaltada (1) la casilla «Upload planned workouts», marcada.",
          pie: "Se marca una vez: desde ahí, los entrenos que te publique tu entrenador te llegan solos.",
          desde: 1,
        },
        {
          id: "garmin-permisos",
          alt: "Pantalla de permisos de Garmin Connect con dos permisos activados y resaltados (2): actividades y entrenos. Resaltado (3) el botón de aceptar.",
          pie: "Si Garmin te pide permiso, deja activados los dos: actividades y entrenos.",
          desde: 2,
        },
      ];
    case "icu-entrenador":
      return [
        {
          id: "icu-entrenador",
          alt: "Página «Athletes» de intervals.icu. Resaltado (1) el botón «Add Coach», arriba.",
          pie: "Tu entrenador acepta la solicitud y desde ahí te publica los entrenos.",
          desde: 1,
        },
      ];
    case "icu-conectar":
      // El OAuth vuelve solo a la app: no hay nada que tocar al otro lado.
      return [];
  }
}

const EXTENSIONES = [".png", ".webp", ".jpg", ".jpeg"] as const;

/** Lo que pone `next.config.ts` en `NEXT_PUBLIC_TUTORIAL_CAPTURAS`: nombres separados por comas. */
export function parsearCapturas(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      // Tal cual (Vercel distingue mayúsculas en las rutas): `capturaReal`
      // solo casa el id en minúsculas con su extensión en minúsculas.
      .filter((s) => EXTENSIONES.some((e) => s.endsWith(e))),
  );
}

/** La ruta pública de la captura real de esa pantalla, o `null` si no hay (se pinta la ilustración). */
export function capturaReal(id: PantallaId, disponibles: ReadonlySet<string>): string | null {
  for (const e of EXTENSIONES) {
    if (disponibles.has(`${id}${e}`)) return `/tutorial/${id}${e}`;
  }
  return null;
}

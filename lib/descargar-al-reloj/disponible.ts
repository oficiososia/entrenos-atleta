/**
 * disponible.ts — ¿Qué ficheros puede bajarse el atleta de ESTA sesión para su
 * reloj? PURO y sin nada de servidor: lo usan la tarjeta del día, la de «Hoy»
 * (para enseñar o no «Descargar para mi reloj») y la ruta que lo genera, así
 * que lo que se ofrece y lo que se sirve no pueden divergir.
 *
 *  · .FIT (entreno planificado de Garmin, que leen también otras marcas) para
 *    carrera, bici y natación;
 *  · .ZWO solo para la bici: es el formato de Zwift, que no tiene natación, y
 *    el encargo lo pide para el rodillo;
 *  · fuerza, nada: ya se hace desde el móvil con la fuerza guiada;
 *  · una sesión sin pasos (el texto libre del entrenador) tampoco: no hay nada
 *    que el reloj pueda seguir, y se dice en una línea.
 */
import type { Step } from "@/lib/workouts/structure";

export type FormatoDelReloj = "fit" | "zwo";

export type MotivoSinFichero = "fuerza" | "texto-libre" | "sin-deporte";

export type Disponibilidad =
  | { ok: true; formatos: FormatoDelReloj[] }
  | { ok: false; motivo: MotivoSinFichero };

export interface SesionParaElReloj {
  discipline_code: "natacion" | "ciclismo" | "carrera" | null;
  structure: { steps: readonly Step[] } | null;
  strength: readonly unknown[];
}

export function formatosParaElReloj(s: SesionParaElReloj): Disponibilidad {
  if (s.strength.length > 0) return { ok: false, motivo: "fuerza" };
  if (!s.discipline_code) return { ok: false, motivo: "sin-deporte" };
  if (!s.structure || s.structure.steps.length === 0) return { ok: false, motivo: "texto-libre" };
  return { ok: true, formatos: s.discipline_code === "ciclismo" ? ["fit", "zwo"] : ["fit"] };
}

/**
 * La línea que se enseña cuando no hay fichero. `null` = no se dice nada: la
 * fuerza ya tiene su botón («Empezar la fuerza guiada») y sin deporte no hay
 * reloj que valga.
 */
export function motivoEnPantalla(m: MotivoSinFichero): string | null {
  if (m === "texto-libre") return "Tu entrenador la dejó en texto libre: no hay pasos que tu reloj pueda seguir.";
  return null;
}

export const FORMATOS: Record<FormatoDelReloj, { titulo: string; detalle: string }> = {
  fit: { titulo: "Garmin y otros relojes (.FIT)", detalle: "Con tus ritmos, vatios o pulso de cada paso." },
  zwo: { titulo: "Zwift (.ZWO)", detalle: "Para el rodillo, en % de tu FTP." },
};

/** `formato` de la URL → formato válido, o `null`. */
export function leerFormato(v: string | null | undefined): FormatoDelReloj | null {
  return v === "fit" || v === "zwo" ? v : null;
}

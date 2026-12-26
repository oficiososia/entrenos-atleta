/**
 * modelo.ts — QUÉ ES UN AVISO. PURO, sin servidor ni navegador.
 *
 * «Avisos» es la pantalla de detrás de la campana de «Hoy»: lo que ha pasado
 * y te toca saber (te ha escrito tu entrenador, tienes sesiones nuevas, has
 * ganado una insignia, se acerca tu carrera). Hoy no hay tabla de avisos:
 * cada uno SE COMPONE de una fila que ya existe y trae su hora
 * (`componer.ts`, `leer.ts`). El día que la haya
 * (`entrenos-online/supabase/migrations/PROPUESTA_NO_APLICADA_avisos.sql`),
 * la pantalla no cambia: `leerAvisos` devuelve esta misma forma.
 */

/** De qué va el aviso: decide su icono, su color y a dónde lleva. */
export type TipoDeAviso =
  /** Un comentario de tu entrenador en una sesión tuya. (Los mensajes sueltos del chat no son avisos.) */
  | "comentario"
  /** Sesiones nuevas en tu plan. */
  | "plan"
  /** Una insignia ganada. */
  | "insignia"
  /** Tu carrera se acerca. */
  | "carrera";

export type DisciplinaDeAviso = "natacion" | "ciclismo" | "carrera" | "fuerza";

export interface Aviso {
  /**
   * Corto y estable (una letra y un trozo del id de la fila): es lo que el
   * dispositivo recuerda como leído (`leidos.ts`). Solo `[a-z0-9]`.
   */
  id: string;
  tipo: TipoDeAviso;
  /** La frase: «Borja ha comentado tu sesión del martes». */
  titulo: string;
  /** Lo que añade (el mensaje, la fecha); `null` si la frase ya lo dice todo. */
  detalle: string | null;
  /** Cuándo pasó (instante ISO). */
  cuando: string;
  /** A dónde lleva tocarlo. */
  href: string;
  /** Lo que abre, dicho: «Ver la sesión». */
  accion: string;
  /** Ya leído donde vive (un comentario abierto en el chat o en su sesión). */
  leidoEnOrigen: boolean;
  /** La disciplina de la sesión comentada: da su icono y su color. */
  disciplina?: DisciplinaDeAviso | null;
  /**
   * La sesión comentada (id de la asignación): tocar el aviso marca leído su
   * comentario donde vive (`read_at`), y el globo del chat deja de contarlo.
   */
  sesionId?: string | null;
}

/** Lo que la campana necesita de cada aviso para su punto: nada de texto. */
export interface Novedad {
  id: string;
  /** `Date.parse(cuando)`. */
  cuandoMs: number;
  leidoEnOrigen: boolean;
}

/** Hasta cuántos días atrás se mira. Lo anterior ya no es un aviso. */
export const VENTANA_DIAS = 14;

/** Cuántos avisos se enseñan como mucho. */
export const TOPE_DE_AVISOS = 30;

export function aNovedad(a: Pick<Aviso, "id" | "cuando" | "leidoEnOrigen">): Novedad {
  return { id: a.id, cuandoMs: Date.parse(a.cuando), leidoEnOrigen: a.leidoEnOrigen };
}

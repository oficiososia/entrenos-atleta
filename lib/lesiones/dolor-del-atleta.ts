/**
 * dolor-del-atleta.ts — Las reglas PURAS de lo que el atleta apunta de su
 * lesión (decisión 9b): leer el «Dolor 0-10» de una sesión y el «¿Esta
 * mañana, como siempre?» del día siguiente tal como llegan del formulario,
 * elegir a qué lesión se atribuye el dolor, el dolor ya apuntado por sesión,
 * y reconocer el error de «la migración de lesiones (20261024130000) no
 * está aplicada».
 *
 * Lo llaman las actions `saveAssignmentFeedback` y `saveMananaSiguiente`
 * (`app/(app)/actions.ts`), la lectura/escritura de `lib/lesiones/`
 * (`mi-lesion-queries.ts`, `mi-lesion-escritura.ts`) y las páginas que pintan
 * el campo de dolor (inicio y día del calendario). Sin E/S: test colocado.
 */
import type { MiReporte, TarjetaDeLesion } from "@/lib/lesiones/para-el-atleta";

/** Ausente (no tocó el campo), un valor bueno, o basura. */
export type Leido<T> = { ok: true; value: T | null } | { ok: false };

/** «Dolor 0-10»: un entero de 0 a 10; vacío = no lo apuntó. */
export function leerDolor(v: FormDataEntryValue | null): Leido<number> {
  if (v == null || v === "") return { ok: true, value: null };
  if (typeof v !== "string" || !/^(10|[0-9])$/.test(v.trim())) return { ok: false };
  return { ok: true, value: Number(v.trim()) };
}

/** «¿Esta mañana, como siempre?»: `si` / `no`. Aquí es obligatorio. */
export function leerComoSiempre(v: FormDataEntryValue | null): { ok: true; value: boolean } | { ok: false } {
  if (v === "si") return { ok: true, value: true };
  if (v === "no") return { ok: true, value: false };
  return { ok: false };
}

/** ¿Hay que pedirle el dolor? Sí si alguna de sus lesiones abiertas lo pide. */
export function pideDolor(tarjetas: readonly TarjetaDeLesion[]): boolean {
  return tarjetas.some((t) => t.pideDolor);
}

/** Una lesión entre las que puede elegir a cuál va su dolor. */
export interface LesionParaElDolor {
  id: string;
  /** Su título; sin título, la zona («Rodilla derecha»). */
  etiqueta: string;
  /** La zona y el lado («Rodilla derecha»): lo que pregunta «¿Te ha dolido?» al marcar hecho. */
  zona?: string;
}

/**
 * Las lesiones que piden el dolor, en su orden (la más reciente primero). Con
 * más de una, el atleta ELIGE a cuál va (decisión del entrenador, 24-oct-2026).
 */
export function lesionesParaElDolor(tarjetas: readonly TarjetaDeLesion[]): LesionParaElDolor[] {
  return tarjetas.filter((t) => t.pideDolor).map((t) => ({ id: t.id, etiqueta: t.titulo ?? t.zona, zona: t.zona }));
}

/**
 * La lesión a la que se apunta el dolor de una sesión: la que eligió él, si
 * es una de las suyas que lo piden; si no eligió (solo tiene una, o el campo
 * no llegó), la MÁS RECIENTE (`fn_mis_lesiones()` las devuelve por
 * `started_on desc` y `tarjetasDeLesiones` conserva ese orden). `null` = no
 * tiene ninguna que lo pida.
 */
export function lesionDelDolor(tarjetas: readonly TarjetaDeLesion[], elegida?: string | null): string | null {
  const suyas = tarjetas.filter((t) => t.pideDolor);
  if (elegida && suyas.some((t) => t.id === elegida)) return elegida;
  return suyas[0]?.id ?? null;
}

/** La lesión elegida en el formulario (`dolor_lesion`); vacío = no eligió. */
export function leerLesionElegida(v: FormDataEntryValue | null): string | null {
  return typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v.trim()) ? v.trim() : null;
}

/**
 * ¿El error es «falta la migración de lesiones»? La función no está
 * (PGRST202 en la caché de PostgREST, 42883 en Postgres) o la tabla no está
 * (PGRST205 / 42P01). Con eso la app sigue como antes: sin tarjeta y sin
 * campo de dolor. Cualquier otro error SÍ se dice.
 */
export function faltaLaMigracionDeLesiones(error: { code?: string | null } | null | undefined): boolean {
  return ["PGRST202", "42883", "PGRST205", "42P01"].includes(error?.code ?? "");
}

/** El dolor ya apuntado en cada sesión (para que el campo no lo pierda al reabrirse). */
export function dolorPorSesion(reportes: readonly MiReporte[]): Record<string, number> {
  const fuera: Record<string, number> = {};
  for (const r of reportes) if (r.tipo === "sesion" && r.assignment_id && r.dolor != null) fuera[r.assignment_id] = r.dolor;
  return fuera;
}

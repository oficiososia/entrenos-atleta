/**
 * sin-hacer.ts — LA SESIÓN QUE NO SE HIZO, en UN sitio: cuál lo es y cuál es
 * su dirección (`/actividades/sin-hacer/FECHA/ASIGNACIÓN`). PURO. Lo usan las
 * pantallas que la abren (la agenda del Calendario, «Hoy») y la propia ruta.
 *
 * Sigue la convención de la ficha de la sesión (`lib/detalle-sesion/enlace.ts`):
 * `?desde=hoy` dice DE DÓNDE se vino, para que «volver» diga y lleve al sitio
 * de verdad; sin él se vino del Calendario. La sesión va en la ruta, así que
 * aquí no hace falta `?sesion=`.
 *
 * Los ids son los de la asignación (uuid): no llevan nada del atleta.
 */
import type { OrigenDeLaFicha } from "@/lib/detalle-sesion/enlace";

/**
 * ¿No consta que la hiciera? Sigue planificada y su cumplimiento es «no
 * realizado» (`computeCompliance`: pasó su día y no hay actividad). Una
 * OMITIDA no: eso lo dijo el atleta, y su ficha de siempre lo cuenta mejor.
 */
export function noConstaQueLaHiciera(sesion: { status: string; cumplimiento: string }): boolean {
  return sesion.status === "planned" && sesion.cumplimiento === "missed";
}

/** La dirección de la sesión que no se hizo, viniendo de `desde`. */
export function hrefDeLaSesionSinHacer(
  fecha: string,
  asignacion: string,
  { desde }: { desde?: OrigenDeLaFicha | null } = {},
): string {
  const base = `/actividades/sin-hacer/${fecha}/${asignacion}`;
  return desde ? `${base}?desde=${desde}` : base;
}

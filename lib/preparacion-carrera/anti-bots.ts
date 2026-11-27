/**
 * LA BARRERA CONTRA BOTS del formulario público (CHECKLIST F-01, F-02):
 *   · el CAMPO TRAMPA (`sitio_web`, invisible para personas: un bot lo rellena)
 *     y un TIEMPO MÍNIMO de relleno (un bot envía en milisegundos) — ya, sin
 *     proveedor;
 *   · la COMPROBACIÓN DEL PROVEEDOR detrás de una interfaz, que elige el dueño
 *     (DU-09): Cloudflare Turnstile (gratis, sin cookies de seguimiento, guarda
 *     algo técnico que va en la política §12) o Vercel BotID (del mismo
 *     alojamiento, sin widget). Hoy no hay ninguno: `comprobadorSinProveedor`
 *     deja pasar y lo dice en el registro; la página sigue APAGADA.
 *
 * Puro salvo el proveedor. Lo llama la acción de `app/preparar/[carrera]/`.
 */

export const CAMPO_TRAMPA = "sitio_web";
export const CAMPO_TIEMPO = "abierto_en";

/** Segundos mínimos entre que se pinta el formulario y se envía (F-02). */
export const SEGUNDOS_MINIMOS_DE_RELLENO = 4;

export type MotivoDeBot = "campo_trampa" | "demasiado_rapido" | "proveedor";

export interface ComprobadorDeBots {
  nombre: "ninguno" | "turnstile" | "botid";
  comprobar(entrada: { ficha: string | null; ipHuella: string }): Promise<{ ok: boolean }>;
}

/** El de hoy: no hay proveedor (DU-09 pendiente). */
export const comprobadorSinProveedor: ComprobadorDeBots = {
  nombre: "ninguno",
  async comprobar() {
    return { ok: true };
  },
};

export function comprobadorDelEntorno(env: Record<string, string | undefined> = process.env): ComprobadorDeBots {
  void env.PREPARAR_CARRERA_ANTIBOTS; // «turnstile» | «botid» cuando el dueño elija; aquí su comprobador.
  return comprobadorSinProveedor;
}

/** Lo que se mira sin proveedor: el campo trampa vacío y un tiempo de relleno humano. */
export function pareceUnBot(f: { get(n: string): FormDataEntryValue | null }, ahoraMs: number): MotivoDeBot | null {
  const trampa = f.get(CAMPO_TRAMPA);
  if (trampa !== null && String(trampa).trim() !== "") return "campo_trampa";
  const abierto = Number(f.get(CAMPO_TIEMPO));
  if (!Number.isFinite(abierto) || abierto <= 0 || ahoraMs - abierto < SEGUNDOS_MINIMOS_DE_RELLENO * 1000) return "demasiado_rapido";
  return null;
}

/** La hora de apertura que viaja oculta en el formulario (la pinta el servidor en cada petición). */
export function horaDeApertura(): number {
  return Date.now();
}

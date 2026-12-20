/**
 * temporizador.ts — El DESCANSO entre series.
 *
 * Se guarda cuándo empezó y cuánto dura, nunca «cuánto queda»: el móvil congela
 * los `setInterval` con la pantalla apagada o la app en segundo plano, y un
 * contador que resta de uno en uno se quedaría atrás. Al volver, lo que queda se
 * calcula con el reloj. PURO: el `now` lo pone quien llama.
 */

export interface Descanso {
  /** `Date.now()` del momento en que empezó. */
  empiezaEn: number;
  /** Duración total en segundos (la pautada más lo que el atleta sume o quite). */
  totalS: number;
}

export function empezarDescanso(totalS: number, now: number): Descanso {
  return { empiezaEn: now, totalS: Math.max(0, Math.round(totalS)) };
}

/** Segundos que quedan, redondeados hacia arriba (1,2 s → «0:02»), nunca negativos. */
export function restanteS(d: Descanso, now: number): number {
  const ms = d.empiezaEn + d.totalS * 1000 - now;
  return ms <= 0 ? 0 : Math.ceil(ms / 1000);
}

export function haAcabado(d: Descanso, now: number): boolean {
  return restanteS(d, now) === 0;
}

/** Fracción que QUEDA (1 al empezar, 0 al acabar), para el anillo. */
export function fraccionRestante(d: Descanso, now: number): number {
  if (d.totalS <= 0) return 0;
  const ms = d.empiezaEn + d.totalS * 1000 - now;
  return Math.min(1, Math.max(0, ms / (d.totalS * 1000)));
}

/**
 * ±15 s. Quitar nunca deja un descanso que «ya acabó hace rato»: como mucho lo
 * termina ahora.
 */
export function sumarAlDescanso(d: Descanso, deltaS: number, now: number): Descanso {
  const transcurridoS = Math.max(0, (now - d.empiezaEn) / 1000);
  const totalS = Math.max(Math.ceil(transcurridoS), d.totalS + deltaS);
  return { ...d, totalS };
}

/** 108 → «1:48», 5 → «0:05». */
export function formatoReloj(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

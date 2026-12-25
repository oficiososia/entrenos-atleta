/**
 * registro.ts — El REGISTRO de la fuerza guiada: por qué serie va, qué ha hecho
 * en cada una y cuándo descansa. Un reductor puro (estado + acción → estado);
 * el reloj (`now`) lo pone quien llama. Lo prueba `registro.test.ts` y lo pinta
 * `components/fuerza-guiada/fuerza-guiada.tsx`.
 *
 * Reglas:
 *  · Cada serie arranca con lo PAUTADO (reps o segundos) y con los kg de la serie
 *    anterior del mismo ejercicio; en la primera, con los de la última vez. Si no
 *    hay ninguno, el campo de kg queda vacío para que lo apunte: no se inventa.
 *  · Marcar una serie la guarda TAL CUAL la dejó (5 reps pautadas y 4 hechas son
 *    4) y pasa al descanso de su línea; si la línea no tiene descanso, a la
 *    siguiente serie directamente. Tras la última serie de todas, al resumen.
 *  · Saltar un ejercicio no apunta nada de sus series que falten.
 *  · Se puede volver a una serie ya hecha para corregirla.
 */

import { seriesEnOrden, type PlanDeFuerza } from "./plan";
import { empezarDescanso, sumarAlDescanso, type Descanso } from "./temporizador";

export type Fase = "empezar" | "serie" | "descanso" | "resumen";

export interface SerieHecha {
  reps: number | null;
  kg: number | null;
  segundos: number | null;
  /** `Date.now()` al marcarla. */
  hechaEn: number;
}

export interface Borrador {
  reps: number | null;
  kg: number | null;
  segundos: number | null;
}

export interface EstadoDeFuerza {
  fase: Fase;
  /** La serie en la que está (o la siguiente, si descansa). */
  ejercicio: number;
  numero: number;
  borrador: Borrador;
  /** Clave `${ejercicio}:${numero}`. */
  hechas: Record<string, SerieHecha>;
  saltados: number[];
  descanso: Descanso | null;
  empezadoEn: number | null;
  terminadoEn: number | null;
}

export type Campo = "reps" | "kg" | "segundos";

export type Accion =
  | { tipo: "empezar"; now: number }
  | { tipo: "ajustar"; campo: Campo; delta: number }
  | { tipo: "fijar"; campo: Campo; valor: number | null }
  | { tipo: "serieHecha"; now: number }
  | { tipo: "sumarDescanso"; deltaS: number; now: number }
  | { tipo: "terminarDescanso" }
  | { tipo: "saltarEjercicio"; now: number }
  | { tipo: "irASerie"; ejercicio: number; numero: number }
  | { tipo: "terminar"; now: number };

/** Lo que mueve cada toque de ±: 1 rep, 2,5 kg (el disco más pequeño habitual), 5 s. */
export const PASO: Record<Campo, number> = { reps: 1, kg: 2.5, segundos: 5 };
const MAXIMO: Record<Campo, number> = { reps: 500, kg: 1000, segundos: 7200 };

export function claveDeSerie(ejercicio: number, numero: number): string {
  return `${ejercicio}:${numero}`;
}

export function estadoInicial(plan: PlanDeFuerza): EstadoDeFuerza {
  return {
    fase: plan.ejercicios.length === 0 ? "resumen" : "empezar",
    ejercicio: 0,
    numero: 1,
    borrador: borradorPara(plan, {}, 0, 1),
    hechas: {},
    saltados: [],
    descanso: null,
    empezadoEn: null,
    terminadoEn: null,
  };
}

/** Con qué arranca una serie: lo pautado y los kg de referencia. */
export function borradorPara(
  plan: PlanDeFuerza,
  hechas: Record<string, SerieHecha>,
  ejercicio: number,
  numero: number,
): Borrador {
  const e = plan.ejercicios[ejercicio];
  if (!e) return { reps: null, kg: null, segundos: null };
  const yaHecha = hechas[claveDeSerie(ejercicio, numero)];
  if (yaHecha) return { reps: yaHecha.reps, kg: yaHecha.kg, segundos: yaHecha.segundos };
  let kg: number | null = null;
  if (e.llevaKg) {
    for (let n = numero - 1; n >= 1 && kg == null; n--) kg = hechas[claveDeSerie(ejercicio, n)]?.kg ?? null;
    kg ??= e.ultimaKg;
  }
  return {
    reps: e.regimen === "tiempo" ? null : e.repsPauta,
    kg,
    segundos: e.regimen === "tiempo" ? e.segundosPauta : null,
  };
}

/** La siguiente serie por hacer después de (ejercicio, numero), sin hechas ni saltadas. */
function siguiente(
  plan: PlanDeFuerza,
  hechas: Record<string, SerieHecha>,
  saltados: readonly number[],
  ejercicio: number,
  numero: number,
): { ejercicio: number; numero: number } | null {
  const orden = seriesEnOrden(plan);
  const desde = orden.findIndex((s) => s.ejercicio === ejercicio && s.numero === numero);
  const pendiente = (s: { ejercicio: number; numero: number }) =>
    !saltados.includes(s.ejercicio) && !hechas[claveDeSerie(s.ejercicio, s.numero)];
  return orden.slice(desde + 1).find(pendiente) ?? orden.slice(0, Math.max(0, desde)).find(pendiente) ?? null;
}

function limitar(campo: Campo, v: number): number {
  const redondo = campo === "kg" ? Math.round(v * 100) / 100 : Math.round(v);
  return Math.min(MAXIMO[campo], Math.max(0, redondo));
}

/**
 * Un peso de 0 no es un peso: es el campo sin tocar (o vaciado con el «−»).
 * Se guarda como «sin apuntar» (`null`), nunca como 0 kg levantados.
 */
function sinCero(campo: Campo, valor: number | null): number | null {
  return campo === "kg" && valor != null && valor <= 0 ? null : valor;
}

export function registrar(plan: PlanDeFuerza, estado: EstadoDeFuerza, accion: Accion): EstadoDeFuerza {
  switch (accion.tipo) {
    case "empezar":
      if (estado.fase !== "empezar") return estado;
      return { ...estado, fase: "serie", empezadoEn: accion.now };

    case "ajustar": {
      const actual = estado.borrador[accion.campo];
      const base = actual ?? (accion.delta > 0 ? 0 : null);
      if (base == null) return estado;
      const valor = sinCero(accion.campo, limitar(accion.campo, base + accion.delta));
      return { ...estado, borrador: { ...estado.borrador, [accion.campo]: valor } };
    }

    case "fijar": {
      const v = accion.valor;
      const valor = v == null || !Number.isFinite(v) ? null : sinCero(accion.campo, limitar(accion.campo, v));
      return { ...estado, borrador: { ...estado.borrador, [accion.campo]: valor } };
    }

    case "serieHecha": {
      if (estado.fase !== "serie") return estado;
      const { reps, segundos } = estado.borrador;
      const kg = sinCero("kg", estado.borrador.kg);
      if (reps == null && kg == null && segundos == null) return estado;
      const hechas = {
        ...estado.hechas,
        [claveDeSerie(estado.ejercicio, estado.numero)]: { reps, kg, segundos, hechaEn: accion.now },
      };
      const sig = siguiente(plan, hechas, estado.saltados, estado.ejercicio, estado.numero);
      if (!sig) {
        return { ...estado, hechas, fase: "resumen", descanso: null, terminadoEn: accion.now };
      }
      const descansoS = plan.ejercicios[estado.ejercicio]?.descansoS ?? 0;
      return {
        ...estado,
        hechas,
        ejercicio: sig.ejercicio,
        numero: sig.numero,
        borrador: borradorPara(plan, hechas, sig.ejercicio, sig.numero),
        fase: descansoS > 0 ? "descanso" : "serie",
        descanso: descansoS > 0 ? empezarDescanso(descansoS, accion.now) : null,
      };
    }

    case "sumarDescanso":
      if (estado.fase !== "descanso" || !estado.descanso) return estado;
      return { ...estado, descanso: sumarAlDescanso(estado.descanso, accion.deltaS, accion.now) };

    case "terminarDescanso":
      if (estado.fase !== "descanso") return estado;
      return { ...estado, fase: "serie", descanso: null };

    case "saltarEjercicio": {
      if (estado.fase !== "serie" && estado.fase !== "descanso") return estado;
      const saltados = [...estado.saltados, estado.ejercicio];
      const sig = siguiente(plan, estado.hechas, saltados, estado.ejercicio, estado.numero);
      if (!sig) return { ...estado, saltados, fase: "resumen", descanso: null, terminadoEn: accion.now };
      return {
        ...estado,
        saltados,
        ejercicio: sig.ejercicio,
        numero: sig.numero,
        borrador: borradorPara(plan, estado.hechas, sig.ejercicio, sig.numero),
        fase: "serie",
        descanso: null,
      };
    }

    case "irASerie": {
      if (!plan.ejercicios[accion.ejercicio]) return estado;
      if (accion.numero < 1 || accion.numero > plan.ejercicios[accion.ejercicio]!.series) return estado;
      return {
        ...estado,
        ejercicio: accion.ejercicio,
        numero: accion.numero,
        saltados: estado.saltados.filter((s) => s !== accion.ejercicio),
        borrador: borradorPara(plan, estado.hechas, accion.ejercicio, accion.numero),
        fase: "serie",
        descanso: null,
        terminadoEn: null,
      };
    }

    case "terminar":
      return { ...estado, fase: "resumen", descanso: null, terminadoEn: estado.terminadoEn ?? accion.now };
  }
}

/** Cuántas series lleva hechas. */
export function seriesHechas(estado: EstadoDeFuerza): number {
  return Object.keys(estado.hechas).length;
}

/* -------------------------------------------------------------------------- */
/* Guardar a medias en el móvil (localStorage)                                */
/* -------------------------------------------------------------------------- */

interface Guardado {
  v: 1;
  /** Para no restaurar un registro de otra prescripción (el entrenador la cambió). */
  firma: string;
  estado: EstadoDeFuerza;
}

/** Huella de la prescripción: si cambia una línea, lo guardado ya no vale. */
export function firmaDelPlan(plan: PlanDeFuerza): string {
  return plan.ejercicios
    .map((e) => [e.itemId, e.series, e.repsPauta, e.segundosPauta, e.descansoS].join(","))
    .join("|");
}

export function serializar(plan: PlanDeFuerza, estado: EstadoDeFuerza): string {
  const g: Guardado = { v: 1, firma: firmaDelPlan(plan), estado };
  return JSON.stringify(g);
}

/** `null` si no hay nada, está roto o es de otra prescripción. */
export function deserializar(plan: PlanDeFuerza, texto: string | null): EstadoDeFuerza | null {
  if (!texto) return null;
  try {
    const g = JSON.parse(texto) as Partial<Guardado>;
    if (g.v !== 1 || g.firma !== firmaDelPlan(plan) || !g.estado) return null;
    const e = g.estado;
    if (!["empezar", "serie", "descanso", "resumen"].includes(e.fase)) return null;
    if (!plan.ejercicios[e.ejercicio] || typeof e.hechas !== "object" || e.hechas == null) return null;
    return e;
  } catch {
    return null;
  }
}

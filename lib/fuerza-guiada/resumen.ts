/**
 * resumen.ts — Lo que se enseña al acabar y lo que se GUARDA.
 *
 * El resumen compara lo pautado con lo hecho, serie a serie. Una serie «se
 * quedó corta» si hizo menos reps (o segundos) de los pautados; los kg no
 * cuentan para eso: sin 1RM no sabemos qué kg eran «los suyos».
 *
 * `filasParaGuardar` es exactamente lo que va a `strength_set_logs`
 * (migración 20261220210000 en entrenos-online). Una línea sin `id` no se puede
 * colgar de nada y no se guarda.
 *
 * PURO: lo prueba `resumen.test.ts`.
 */

import { formatoKg, type PlanDeFuerza } from "./plan";
import { claveDeSerie, type EstadoDeFuerza } from "./registro";

export interface SerieDelResumen {
  texto: string;
  corta: boolean;
}

export interface EjercicioDelResumen {
  nombre: string;
  pauta: string;
  hechas: SerieDelResumen[];
  /** «× 70 kg», «× 60–62,5 kg»; null si no apuntó kg. */
  carga: string | null;
  saltado: boolean;
}

export interface ResumenDeFuerza {
  seriesHechas: number;
  seriesTotales: number;
  /** Suma de reps × kg de las series con las dos cosas. */
  kgLevantados: number;
  /** Minutos desde que empezó hasta la última serie; null si no hay los dos. */
  minutos: number | null;
  porDebajo: number;
  ejercicios: EjercicioDelResumen[];
}

export function resumenDeLaSesion(plan: PlanDeFuerza, estado: EstadoDeFuerza): ResumenDeFuerza {
  let seriesHechas = 0;
  let kgLevantados = 0;
  let porDebajo = 0;
  let ultima: number | null = null;

  const ejercicios = plan.ejercicios.map((e): EjercicioDelResumen => {
    const hechas: SerieDelResumen[] = [];
    const kgs: number[] = [];
    for (let n = 1; n <= e.series; n++) {
      const h = estado.hechas[claveDeSerie(e.indice, n)];
      if (!h) continue;
      seriesHechas += 1;
      ultima = Math.max(ultima ?? 0, h.hechaEn);
      if (h.kg != null) kgs.push(h.kg);
      if (h.kg != null && h.reps != null) kgLevantados += h.kg * h.reps;
      const tiempo = e.regimen === "tiempo";
      const valor = tiempo ? h.segundos : h.reps;
      const pauta = tiempo ? e.segundosPauta : e.repsPauta;
      const corta = valor != null && pauta != null && valor < pauta;
      if (corta) porDebajo += 1;
      hechas.push({ texto: valor == null ? "—" : tiempo ? `${valor}s` : String(valor), corta });
    }
    const min = kgs.length ? Math.min(...kgs) : null;
    const max = kgs.length ? Math.max(...kgs) : null;
    const carga =
      min == null || max == null ? null : min === max ? `× ${formatoKg(min)} kg` : `× ${formatoKg(min)}–${formatoKg(max)} kg`;
    return {
      nombre: e.nombre,
      pauta: e.carga ? `${e.dosis} · ${e.carga.replace(" 1RM", "")}` : e.dosis,
      hechas,
      carga,
      saltado: estado.saltados.includes(e.indice) && hechas.length < e.series,
    };
  });

  const minutos =
    estado.empezadoEn != null && ultima != null ? Math.max(1, Math.round((ultima - estado.empezadoEn) / 60000)) : null;

  return {
    seriesHechas,
    seriesTotales: plan.totalSeries,
    kgLevantados: Math.round(kgLevantados),
    minutos,
    porDebajo,
    ejercicios,
  };
}

/** Una fila de `strength_set_logs` (sin `assignment_id`, que pone el servidor). */
export interface FilaDeSerie {
  item_id: number;
  set_no: number;
  reps_done: number | null;
  load_kg: number | null;
  duration_s: number | null;
  done_at: string;
}

export function filasParaGuardar(plan: PlanDeFuerza, estado: EstadoDeFuerza): FilaDeSerie[] {
  const out: FilaDeSerie[] = [];
  for (const e of plan.ejercicios) {
    if (e.itemId == null) continue;
    for (let n = 1; n <= e.series; n++) {
      const h = estado.hechas[claveDeSerie(e.indice, n)];
      if (!h) continue;
      if (h.reps == null && h.kg == null && h.segundos == null) continue;
      out.push({
        item_id: e.itemId,
        set_no: n,
        reps_done: h.reps,
        // Un 0 de un estado antiguo tampoco se guarda como peso levantado.
        load_kg: h.kg != null && h.kg > 0 ? h.kg : null,
        duration_s: h.segundos,
        done_at: new Date(h.hechaEn).toISOString(),
      });
    }
  }
  return out;
}

/**
 * Comentario de respaldo para el entrenador cuando la tabla de series aún no
 * existe: lo hecho, en texto, para que no se pierda. Corto: va a la nota.
 */
export function resumenEnTexto(r: ResumenDeFuerza): string {
  return r.ejercicios
    .filter((e) => e.hechas.length > 0)
    .map((e) => `${e.nombre}: ${e.hechas.map((h) => h.texto).join("·")}${e.carga ? ` ${e.carga}` : ""}`)
    .join("; ");
}

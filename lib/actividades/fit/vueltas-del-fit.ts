/**
 * LAS VUELTAS Y LOS LARGOS DE UN .FIT, en la forma común que se guarda en
 * `intervals_activity_details.laps` (la de `intervalosComoVueltas`,
 * `lib/intervals-icu/detalle.ts`), para que la tabla de vueltas las lea igual
 * que las de intervals.icu (`vueltasDeIntervals`).
 *
 * En piscina cada vuelta lleva además sus `lengths`, los largos que detectó el
 * reloj, con su tiempo, su estilo y sus brazadas: es lo que lee
 * `largosDeLasVueltas` (`lib/actividades/largos.ts`). Quien no conozca ese
 * campo reparte la vuelta en largos iguales, como hasta ahora. Puro.
 */

type Mensaje = Readonly<Record<string, unknown>>;

/** Un largo, con los nombres del propio .FIT (los que entiende `largosDeFit`). */
export interface LargoDelFit {
  length_type: "active" | "idle";
  total_timer_time: number;
  swim_stroke: string | null;
  total_strokes: number | null;
}

export interface VueltaDelFit {
  lap_index: number;
  name: string;
  distance: number;
  moving_time: number;
  elapsed_time: number | null;
  average_speed: number | null;
  max_speed: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_cadence: number | null;
  average_watts: number | null;
  weighted_average_watts: number | null;
  total_elevation_gain: number | null;
  total_strokes: number | null;
  lengths?: LargoDelFit[];
}

/** Topes: un reloj no pasa de aquí ni en un ultra; un fichero manipulado, sí. */
const VUELTAS_MAXIMAS = 1000;
const LARGOS_MAXIMOS = 5000;

const pos = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const hora = (v: unknown): number | null => (v instanceof Date && Number.isFinite(v.getTime()) ? v.getTime() : null);
const redondo = (v: number | null, dec: number): number | null => (v == null ? null : Math.round(v * 10 ** dec) / 10 ** dec);

/** Lo que mide la piscina, en metros. Fuera de 10-100 m no es una piscina: es un dato sin rellenar. */
export function piscinaDelFit(v: unknown): number | null {
  const m = pos(v);
  return m != null && m >= 10 && m <= 100 ? redondo(m, 2) : null;
}

function largoDe(l: Mensaje): LargoDelFit | null {
  const tiempo = pos(l.total_timer_time) ?? pos(l.total_elapsed_time);
  if (tiempo == null) return null;
  return {
    length_type: l.length_type === "idle" ? "idle" : "active",
    total_timer_time: redondo(tiempo, 1)!,
    swim_stroke: typeof l.swim_stroke === "string" ? l.swim_stroke.slice(0, 20) : null,
    total_strokes: redondo(pos(l.total_strokes), 0),
  };
}

/** Los `laps` de un .FIT (y sus `lengths`, si es piscina) → vueltas en la forma común. */
export function vueltasDelFit(laps: readonly Mensaje[], lengths: readonly Mensaje[] = []): VueltaDelFit[] {
  const conTiempo = laps
    .slice(0, VUELTAS_MAXIMAS)
    .filter((l) => (pos(l.total_timer_time) ?? pos(l.total_elapsed_time)) != null);
  const vueltas = conTiempo.map((l, i): VueltaDelFit => {
    const tiempo = pos(l.total_timer_time) ?? pos(l.total_elapsed_time)!;
    const distancia = pos(l.total_distance) ?? 0;
    return {
      lap_index: i + 1,
      name: `Vuelta ${i + 1}`,
      distance: redondo(distancia, 1)!,
      moving_time: redondo(tiempo, 1)!,
      elapsed_time: redondo(pos(l.total_elapsed_time), 1),
      average_speed: redondo(pos(l.enhanced_avg_speed) ?? pos(l.avg_speed) ?? (distancia > 0 ? distancia / tiempo : null), 3),
      max_speed: redondo(pos(l.enhanced_max_speed) ?? pos(l.max_speed), 3),
      average_heartrate: redondo(pos(l.avg_heart_rate), 0),
      max_heartrate: redondo(pos(l.max_heart_rate), 0),
      average_cadence: redondo(pos(l.avg_cadence), 0),
      average_watts: redondo(pos(l.avg_power), 0),
      weighted_average_watts: redondo(pos(l.normalized_power), 0),
      total_elevation_gain: redondo(pos(l.total_ascent), 0),
      // En nado, los «ciclos» de la vuelta son brazadas; en bici serían pedaladas.
      total_strokes: l.sport === "swimming" ? redondo(pos(l.total_strokes) ?? pos(l.total_cycles), 0) : null,
    };
  });
  if (vueltas.length === 0 || lengths.length === 0) return vueltas;

  // Cada largo, en la vuelta en la que empezó (la última que ya había empezado).
  const inicios = conTiempo.map((l) => hora(l.start_time) ?? Number.NEGATIVE_INFINITY);
  let k = 0;
  for (const l of lengths.slice(0, LARGOS_MAXIMOS)) {
    const largo = largoDe(l);
    if (!largo) continue;
    const t = hora(l.start_time) ?? hora(l.timestamp);
    if (t != null) while (k + 1 < inicios.length && t >= inicios[k + 1]) k++;
    (vueltas[k].lengths ??= []).push(largo);
  }
  return vueltas;
}

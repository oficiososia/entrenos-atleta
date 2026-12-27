"use client";

import Link from "next/link";
import { Compartido, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";

import { SportIcon, SPORT_COLOR } from "@/components/icons/sport";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { esDeporteDeFuerza, sportLabel, sportToDiscipline } from "@/lib/actividades/discipline";
import { seDesplaza } from "@/lib/actividades/discipline-config";
import {
  formatCalories,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatTimeShort,
  intensityLabel,
} from "@/lib/actividades/format";
import type { ActivitySparkline } from "@/lib/actividades/sparkline";
import { PairModal } from "@/components/actividades/pair-modal";
import { esIdIntervals } from "@/lib/actividades/fusion";
import { tipoSiAporta } from "@/lib/actividades/tipo-si-aporta";
import type { Fuente } from "@/lib/actividades/reglas";
import { RELOJ_SIN_CIFRAS, SEGUN_TRAININGPEAKS, SEGUN_TU_RELOJ } from "@/lib/workouts/cifras-de-la-sesion";

import s from "./pantalla.module.css";

export interface ActivityForCard {
  /**
   * Id canónico (lib/actividades): el de intervals.icu (`i…`) o, si solo
   * llega por TrainingPeaks, el suyo (`tp-<uuid>`).
   */
  id: string;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  /** Con las paradas: para saber si la siguiente es otro deporte del mismo triatlón (`multideporte.ts`). */
  elapsed_time_s?: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  max_watts: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
  matched_assignment_id?: string | null;
  manual_pair?: boolean | null;
  /** De qué fuentes llega (lo enseña el detalle, no la tarjeta). */
  fuentes?: Fuente[];
  /** Plataforma de origen según intervals.icu (GARMIN_CONNECT…), o TRAININGPEAKS. */
  origen?: string | null;
  /**
   * Tiene día pero no hora (solo TrainingPeaks, que no la trae): la tarjeta no
   * pinta ninguna, porque su `start_date_local` es la medianoche del día.
   */
  sin_hora?: boolean;
  /**
   * Perfil real de la actividad (FC/potencia/velocidad), ya reducido a un
   * puñado de puntos en el servidor — ver lib/actividades/sparkline.ts y
   * `getActivitiesForAthlete`. Opcional: el llamador de
   * calendario/dia/[date] todavía no lo rellena, así que aquí llega
   * `undefined` — se trata igual que "sin streams": no se dibuja nada.
   */
  sparkline?: ActivitySparkline | null;
}

/**
 * Color por MÉTRICA (qué se mide), no por marca ni por disciplina — misma
 * familia de tokens que components/actividades/streams-chart.tsx, con par
 * claro/oscuro ya calibrado para no apagarse contra el fondo casi negro.
 */
const SPARKLINE_COLOR: Record<ActivitySparkline["metric"], string> = {
  heartrate: "var(--metric-hr)",
  watts: "var(--metric-power)",
  velocity_smooth: "var(--metric-speed)",
};

/**
 * Sparkline REAL: perfil de la métrica elegida por
 * `computeActivitySparkline` (FC > potencia > velocidad), ya reducido a
 * ~20-40 puntos en el servidor. Antes esto era ruido determinista sembrado
 * con el id de la actividad — ver historial. Sin dato no se llama a este
 * componente en absoluto (ver `showSparkline` en `ActivityCard`).
 */
function Sparkline({ data }: { data: ActivitySparkline }) {
  const W = 80;
  const H = 40;
  const PAD = 4;
  const values = data.points;
  const n = values.length;

  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === max) {
    // Serie plana de verdad (p. ej. ritmo constante en pista): no dividir
    // por cero, dibujar una línea recta a media altura en vez de nada.
    min -= 1;
    max += 1;
  }

  const points = values.map((v, i) => {
    const x = (i / (n - 1)) * W;
    const y = H - PAD - ((v - min) / (max - min)) * (H - PAD * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const path = `M ${points.join(" L ")}`;
  const area = `${path} L ${W},${H} L 0,${H} Z`;
  const color = SPARKLINE_COLOR[data.metric];

  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className="shrink-0"
      aria-hidden
    >
      <path d={area} fill={color} fillOpacity={0.15} />
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Lo que pinta un `formatX` de `lib/actividades/format.ts` cuando no hay dato. */
const SIN_DATO = "—";

export function ActivityCard({
  activity,
  href,
  compartido = true,
}: {
  activity: ActivityForCard;
  href?: string;
  /**
   * ¿Viaja a la cabecera de su detalle (elemento compartido)? Sí por defecto,
   * también en la lista de /actividades (transiciones, 23-dic-2026): React solo
   * pone el nombre a la PAREJA que se forma (la ficha tocada y la silueta del
   * héroe de `actividades/[id]/loading.tsx`), no a las treinta fichas, así que
   * la lista larga no paga nada. `false` para una ficha que no deba viajar.
   */
  compartido?: boolean;
}) {
  const discipline = sportToDiscipline(activity.sport_type);
  const desplazandose = seDesplaza(activity.sport_type);
  const claseDelIcono = cn("size-4 shrink-0", discipline ? SPORT_COLOR[discipline] : "text-[color:var(--color-fg-muted)]");
  const showPower = discipline === "ciclismo" && activity.average_watts != null;
  const sparkline = activity.sparkline;
  // Sin streams reales (actividad sin detalle, o serie sin puntos válidos
  // suficientes) no se dibuja nada — nunca una línea plana inventada.
  const showSparkline = !!sparkline && sparkline.points.length >= 2;
  // Una sesión que solo existe en TrainingPeaks es de antes del plan: nunca se
  // empareja ni se da por hecha desde aquí (`manuallyPairActivity` la rechaza),
  // así que no se ofrece el botón: solo las de intervals.icu.
  const sePuedeEmparejar = esIdIntervals(activity.id);

  // Solo en TrainingPeaks (`tp-…`): historial importado, no del reloj.
  const esDeTrainingPeaks = !esIdIntervals(activity.id) && activity.id.startsWith("tp-");
  const tipo = tipoSiAporta(activity.sport_type, activity.name);
  const hora = activity.sin_hora
    ? null
    : // La hora del reloj del atleta, igual en el servidor y en el navegador
      // (`formatTimeShort`, lib/actividades/format.ts): nunca el huso de quien pinta.
      formatTimeShort(activity.start_date_local);

  // Solo las cifras que hay: una fila de «—» en cada tarjeta era ruido.
  const cifras: Array<{ etiqueta: string; valor: string }> = [
    // En el gimnasio no se va a ningún sitio: ni distancia, ni velocidad, ni desnivel.
    { etiqueta: "Distancia", valor: desplazandose ? formatDistance(activity.distance_m, discipline) : SIN_DATO },
    { etiqueta: "Tiempo", valor: formatDuration(activity.moving_time_s) },
    {
      etiqueta: intensityLabel(discipline),
      valor: desplazandose ? formatIntensity(activity.average_speed_ms, discipline) : SIN_DATO,
    },
    { etiqueta: "Desnivel", valor: desplazandose ? formatElevation(activity.total_elevation_gain) : SIN_DATO },
    ...(activity.has_heartrate
      ? [
          { etiqueta: "FC media", valor: formatHR(activity.average_heartrate) },
          { etiqueta: "FC máx", valor: formatHR(activity.max_heartrate) },
        ]
      : []),
    ...(showPower
      ? [
          { etiqueta: "Potencia", valor: formatPower(activity.average_watts) },
          { etiqueta: "Pot. máx", valor: formatPower(activity.max_watts) },
        ]
      : []),
    ...(activity.calories != null
      ? [{ etiqueta: "Calorías", valor: formatCalories(activity.calories) }]
      : []),
  ].filter((c) => c.valor !== SIN_DATO);

  // Con su nombre: es la misma actividad que la cabecera de su detalle
  // (`app/(app)/actividades/[id]/page.tsx`), y viaja hasta allí al abrirla.
  // Amanecer (2-nov-2026): vidrio con la raya de su disciplina a la izquierda
  // (`pantalla.module.css`), como las fichas del calendario.
  const ficha = (
      <article className={cn("vidrio", s.ficha)} data-disciplina={discipline ?? undefined}>
        {/* Cabecera: el nombre y, debajo, la hora y el tipo si aporta algo, con
            el icono en el color de la disciplina. La disciplina NO se repite en
            un chip: la dicen la raya y casi siempre el propio nombre; sin hora
            ni tipo no queda un icono suelto en su línea. */}
        <header className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {/* Dos líneas: el nombre lo pone el atleta o su reloj y en una se
                cortaba lo que lo distingue («Rodaje + 6×… »). */}
            <h3 className={s.fichaTitulo}>{activity.name ?? sportLabel(activity.sport_type)}</h3>
            {(hora || tipo) && (
              <p className="flex items-center gap-1.5 text-[length:var(--fs-3)] font-semibold text-[color:var(--color-fg-muted)]">
                {esDeporteDeFuerza(activity.sport_type) ? (
                  <Icon name="fuerza" className={claseDelIcono} aria-hidden />
                ) : (
                  <SportIcon discipline={discipline} className={claseDelIcono} aria-hidden />
                )}
                {hora && <time>{hora}</time>}
                {hora && tipo && <span aria-hidden>·</span>}
                {tipo}
              </p>
            )}
          </div>
          {showSparkline && sparkline && <Sparkline data={sparkline} />}
        </header>

        {/* Cifras: el mismo bloque que el detalle (components/ui/cifra-clave.tsx),
            en compacto y sin marco propio — ya va dentro de la tarjeta. */}
        {cifras.length > 0 && (
          <CifrasClave sinMarco compacta fluida aria-label="Cifras de la actividad">
            {cifras.map((c) => (
              <CifraClave key={c.etiqueta} etiqueta={c.etiqueta} valor={c.valor} cuenta={false} />
            ))}
          </CifrasClave>
        )}

        {/* De dónde salen las cifras, en una línea (QA 9-nov, «según plan /
            según reloj»): el MISMO texto que Hoy y el día
            (`lib/workouts/cifras-de-la-sesion.ts`). Las plataformas concretas
            las dice el detalle. */}
        <p className="text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">
          {esDeTrainingPeaks ? SEGUN_TRAININGPEAKS : cifras.length > 0 ? SEGUN_TU_RELOJ : RELOJ_SIN_CIFRAS}
        </p>
        {sePuedeEmparejar && (
          <footer
            className="flex items-center justify-end gap-2"
            onClick={(e) => {
              // The card may be inside a <Link>; stop the bubble so opening the
              // modal doesn't navigate to the activity detail.
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <PairModal
              activityId={activity.id}
              activityDateIso={activity.start_date_local}
              currentAssignmentId={activity.matched_assignment_id ?? null}
              isManual={!!activity.manual_pair}
            />
          </footer>
        )}
      </article>
  );
  const card = compartido ? <Compartido nombre={`actividad-${activity.id}`}>{ficha}</Compartido> : ficha;

  if (href) {
    return (
      <Link
        href={href}
        transitionTypes={IR_AL_DETALLE}
        className="pulsable pulsable-tarjeta block cursor-pointer rounded-[var(--radius-tarjeta)]"
      >
        {card}
      </Link>
    );
  }
  return card;
}

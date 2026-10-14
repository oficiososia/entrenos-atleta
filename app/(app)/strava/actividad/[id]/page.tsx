import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Bolt,
  Briefcase,
  Clock,
  ExternalLink,
  Flame,
  Gauge,
  Heart,
  Home,
  MapPin,
  Mountain,
  RefreshCcw,
  RotateCw,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

import { createClient } from "@/lib/supabase/server";
import { fetchAndStoreActivityDetail } from "@/lib/strava/detail";
import { sportLabel } from "@/lib/strava/discipline";
import { getSportConfig } from "@/lib/strava/discipline-config";
import {
  cadenceLabel,
  formatCadence,
  formatCalories,
  formatDateLong,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHR,
  formatIntensity,
  formatPower,
  formatSpeed,
  formatTimeShort,
  intensityLabel,
} from "@/lib/strava/format";
import {
  lapsToLengths,
  totalLengths,
  averageSwolf,
  isOpenWaterSwim,
  type SwimLap,
} from "@/lib/strava/swim";
import { ActivityMap } from "@/components/strava/activity-map";
import { ActivityWeather } from "@/components/strava/activity-weather";
import { ZoneBars } from "@/components/strava/zone-bars";
import { SplitsTable, type SplitMetric } from "@/components/strava/splits-table";
import { BestEfforts, type BestEffort } from "@/components/strava/best-efforts";
import {
  StreamsChart,
  type CompactStreams,
} from "@/components/strava/streams-chart";
import { ComplianceRibbon } from "@/components/strava/compliance-ribbon";
import { AutoIntervalsList } from "@/components/strava/auto-intervals-list";
import { buildOverlay, type OverlaySpan } from "@/lib/strava/overlay";
import { detectIntervals } from "@/lib/strava/intervals-detect";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import { comoRegistroClima } from "@/lib/strava/weather-view";
import { requireAthlete } from "@/lib/auth";
import { esIdTp, etiquetaOrigen, type Actividad } from "@/lib/actividades/fusion";
import { leerActividad, type ClienteActividades } from "@/lib/actividades/leer";
import { traerDetalleIcu } from "@/lib/intervals-icu/detalle";
import { getIcuToken } from "@/lib/intervals-icu/rpc";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import { LapsTable, type LapRow } from "@/components/strava/laps-table";
import { SwimLengths } from "@/components/strava/swim-lengths";
import { SwimOpenWater } from "@/components/strava/swim-open-water";
import {
  AvisoSoloTrainingPeaks,
  hayNotasDeTrainingPeaks,
  NotasDeTrainingPeaksCard,
} from "@/components/strava/trainingpeaks-notas";
import type { ZoneBucket } from "@/lib/strava/zones";
import { Page } from "@/components/layout/layouts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SportIcon, SPORT_BG, SPORT_COLOR } from "@/components/icons/sport";

import styles from "@/components/strava/strava.module.css";

/**
 * LA ACTIVIDAD, de cualquier fuente (`lib/actividades`): la de Strava con lo
 * que aporte su gemela de intervals.icu o de TrainingPeaks, o la que solo llega
 * por una de ellas. Una que solo llega por TrainingPeaks (`sin_hora`) trae el
 * resumen y lo que el atleta anotó, pero ni hora, ni streams, ni mapa, ni clima.
 * El clima (`weather`) es solo de Strava y va como `unknown`: se valida con
 * `comoRegistroClima` antes de tratarlo como `RegistroClimaActividad`.
 */
type ActivityFull = Actividad;

interface DetailRow {
  hr_zone_buckets: ZoneBucket[] | null;
  power_zone_buckets: ZoneBucket[] | null;
  splits_metric: SplitMetric[] | null;
  best_efforts: BestEffort[] | null;
  streams: CompactStreams | null;
  laps: LapRow[] | null;
}

const TODO_EL_DETALLE = [
  "hr_zone_buckets",
  "power_zone_buckets",
  "pace_zone_times",
  "splits_metric",
  "best_efforts",
  "streams",
  "laps",
] as const;

/**
 * La actividad y su detalle, fundidos. Un fallo de consulta NO es «esta
 * actividad no existe»: lanzar lleva al `error.tsx` de (app), que ofrece
 * reintentar, en vez de a un 404.
 */
async function fetchActivity(id: string): Promise<ActivityFull | null> {
  const supabase = await createClient();
  const r = await leerActividad(supabase as ClienteActividades, id, {
    completa: true,
    detalle: TODO_EL_DETALLE,
  });
  if (!r.ok) {
    console.error("[actividad] lectura", r.error);
    throw new Error("No hemos podido cargar esta actividad.");
  }
  return r.actividad;
}

/** El detalle, o `null` si ninguna fuente tiene NADA guardado todavía. */
function detalleDe(a: ActivityFull): DetailRow | null {
  const d = a.detalle;
  if (!d) return null;
  const vacio = Object.values(d).every((v) => v == null || (Array.isArray(v) && v.length === 0));
  return vacio ? null : (d as unknown as DetailRow);
}

/**
 * Sin detalle guardado, se pide a la fuente que lo tenga: a Strava si la
 * actividad tiene fila de Strava (como siempre), y a intervals.icu si solo
 * llega por allí (con el permiso del atleta). Devuelve si se trajo algo.
 */
async function traerDetalleQueFalta(a: ActivityFull, athleteId: string): Promise<boolean> {
  if (a.strava_id != null) {
    const r = await fetchAndStoreActivityDetail(a.strava_id);
    if (r.ok) return true;
  }
  if (a.intervals_id) {
    const token = await getIcuToken(athleteId);
    if (!token) return false;
    const r = await traerDetalleIcu({
      supabase: (await createClient()) as ClienteActividades,
      icuActivityId: a.intervals_id,
      credential: { kind: "athlete-token", accessToken: token },
    });
    return r.ok;
  }
  return false;
}

/**
 * Carga la `WorkoutStructure` del entreno emparejado con esta actividad
 * (vía `matched_assignment_id` de su fuente → `workout_assignments.workout_id`
 * → `workouts.structure`). Devuelve null si no hay match o la estructura no es
 * válida.
 *
 * Consulta dedicada para no acoplar este page a `lib/athlete/queries.ts` (que
 * está siendo refactorizado en paralelo).
 */
async function fetchMatchedStructure(
  matchedAssignmentId: string | null,
): Promise<WorkoutStructure | null> {
  if (!matchedAssignmentId) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_assignments")
    .select("workouts ( structure )")
    .eq("id", matchedAssignmentId)
    .maybeSingle();
  // Accesorio: sin estructura la pantalla solo deja de comparar con lo
  // prescrito. Se registra y se sigue.
  if (error) {
    console.warn("[actividad] estructura emparejada", error);
    return null;
  }
  const structure = (data as { workouts: { structure: unknown } | null } | null)
    ?.workouts?.structure;
  return isValidStructure(structure) ? (structure as WorkoutStructure) : null;
}

type TabKey = "resumen" | "zonas" | "splits" | "vueltas" | "mapa";

const TAB_LABELS: Record<TabKey, string> = {
  resumen: "Resumen",
  zonas: "Zonas",
  splits: "Splits",
  vueltas: "Vueltas",
  mapa: "Mapa",
};

export default async function ActivityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  // Id canónico: el de Strava (dígitos), el de intervals.icu (`i` + dígitos) o
  // el de TrainingPeaks (`tp-<uuid>`).
  if (!esIdTp(id) && !/^i?\d+$/.test(id)) notFound();

  const firstActivity = await fetchActivity(id);
  if (!firstActivity) notFound();
  // Pedida por el id de intervals.icu o de TrainingPeaks de una sesión que
  // también está en Strava: la actividad es UNA, con el id de Strava.
  if (firstActivity.id !== id) redirect(`/strava/actividad/${firstActivity.id}`);

  let activity: ActivityFull = firstActivity;
  let detail: DetailRow | null = detalleDe(firstActivity);

  // Sin detalle guardado: se pide a su fuente (camino excepcional) y se relee.
  if (!detail) {
    const athleteParaDetalle = await requireAthlete();
    if (await traerDetalleQueFalta(activity, athleteParaDetalle.id)) {
      activity = (await fetchActivity(id)) ?? activity;
      detail = detalleDe(activity);
    }
  }

  const cfg = getSportConfig(activity.sport_type);
  // Enlaces a cada fuente que la tiene (y un rótulo discreto del origen).
  const stravaUrl =
    activity.strava_id != null ? `https://www.strava.com/activities/${activity.strava_id}` : null;
  const intervalsUrl = activity.intervals_id
    ? `https://intervals.icu/activities/${activity.intervals_id}`
    : null;
  const origen = etiquetaOrigen(activity);
  // Sin hora, `start_date_local` es la medianoche UTC del día: formateada en la
  // zona del servidor podría caer en el día anterior. Se pide el mediodía del
  // mismo día, que cae en él en cualquier zona.
  const fechaParaMostrar = activity.sin_hora
    ? `${activity.start_date_local.slice(0, 10)}T12:00:00`
    : activity.start_date_local;
  const notasTp = {
    rpe: activity.rpe,
    sensacion: activity.sensacion,
    comentarioAtleta: activity.comentario_atleta,
    comentarioEntrenador: activity.comentario_entrenador,
  };

  // `null` es el caso normal para media app: rodillo, piscina, o actividad
  // anterior a que se empezara a capturar clima. `comoRegistroClima` también
  // descarta cualquier forma que no sea de verdad un `RegistroClimaActividad`
  // (ver su cabecera) — nunca se confía a ciegas en el jsonb crudo.
  const clima = comoRegistroClima(activity.weather);

  // Overlay del plan: aplanamos la `WorkoutStructure` del entreno emparejado
  // y la estiramos a la duración real de la actividad para pintarla sobre los
  // streams. Si no hay match o estructura, no se pinta nada.
  // (Va después porque depende de `activity.matched_assignment_id`.)
  const matchedStructure = await fetchMatchedStructure(
    activity.matched_assignment_id,
  );
  const overlay: OverlaySpan[] =
    matchedStructure && cfg.discipline && activity.moving_time_s
      ? buildOverlay(matchedStructure, activity.moving_time_s, cfg.discipline)
      : [];

  // Intervalos auto-detectados sobre los streams reales. Pasamos los umbrales
  // fisiológicos del atleta autenticado (la página exige sesión arriba en el
  // árbol — no recargamos sesión si ya tenemos `requireAthlete` cacheado).
  const athlete = await requireAthlete();
  // Los umbrales VIGENTES (los de sus zonas, los de su entrenador): las
  // etiquetas Z1–Z8 de los intervalos tienen que decir lo mismo que /zonas.
  // Si no se pueden leer, no se etiqueta nada antes que etiquetar con otros.
  const physiology = await getUmbralesVigentes(
    await createClient(),
    athlete.id,
    typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
      ? athlete.body_weight_kg
      : null,
  );
  const autoIntervals =
    detail?.streams && physiology
      ? detectIntervals(detail.streams, cfg.discipline, physiology)
      : [];
  const intervalMarkers = autoIntervals.map((iv) => ({
    at_s: iv.start_s,
    label: iv.zone != null ? `Z${iv.zone}` : undefined,
  }));

  // Aguas abiertas: natación con GPS y sin piscina. Se detecta a nivel de página
  // (la config de disciplina no ve los datos de la actividad, solo el sport_type).
  const isOpenWater = isOpenWaterSwim({
    discipline: cfg.discipline,
    poolLength: activity.pool_length,
    mapPolyline: activity.map_polyline,
  });

  // Cálculos específicos de natación EN PISCINA (en aguas abiertas no hay largos).
  const swimLengths =
    cfg.showSwimLengths && !isOpenWater
      ? lapsToLengths(detail?.laps as unknown as SwimLap[] | null, activity.pool_length)
      : [];
  const swolfAvg =
    cfg.showSwimLengths && !isOpenWater ? averageSwolf(swimLengths) : null;
  const lengthsCount =
    cfg.showSwimLengths && !isOpenWater
      ? totalLengths(activity.distance_m, activity.pool_length)
      : null;

  // El mapa se muestra para las disciplinas con GPS y, además, para la natación
  // en aguas abiertas (que la config marca sin mapa por defecto por la piscina).
  const showMap = (cfg.showMap || isOpenWater) && !!activity.map_polyline;
  const showPower = cfg.showPower && activity.average_watts != null;
  const cadenceValue =
    cfg.cadenceKind === "strokes"
      ? activity.average_swim_cadence
      : activity.average_cadence;

  const sportBg = cfg.discipline ? SPORT_BG[cfg.discipline] : "bg-[color:var(--color-surface-2)]";
  const sportColor = cfg.discipline ? SPORT_COLOR[cfg.discipline] : "text-[color:var(--color-fg-muted)]";

  // ---- Tabs (mobile only) ----
  const hasHrZones = !!detail?.hr_zone_buckets?.length;
  const hasPowerZones = !!(cfg.showPower && detail?.power_zone_buckets?.length);
  const hasStreams = !!detail?.streams;
  const hasZonesTab = hasHrZones || hasPowerZones || hasStreams;

  const hasSwimLengthsContent = cfg.showSwimLengths && swimLengths.length > 0;
  const hasSplitsContent =
    cfg.showSplitsKm && !!detail?.splits_metric && detail.splits_metric.length > 0;
  const hasSplitsTab = hasSwimLengthsContent || hasSplitsContent || isOpenWater;

  const hasLapsContent =
    cfg.showLaps &&
    !!detail?.laps &&
    detail.laps.length > 1 &&
    !cfg.showSwimLengths;
  const hasBestEffortsContent =
    cfg.showBestEfforts && !!detail?.best_efforts && detail.best_efforts.length > 0;
  const hasVueltasTab = hasLapsContent || hasBestEffortsContent;

  const hasMapaTab = showMap;

  // Orden por disciplina (los no disponibles se filtran)
  const orderByDiscipline: TabKey[] =
    cfg.discipline === "natacion"
      ? ["resumen", "zonas", "splits", "mapa"]
      : cfg.discipline === "ciclismo"
        ? ["resumen", "zonas", "vueltas", "mapa"]
        : cfg.discipline === "carrera"
          ? ["resumen", "zonas", "splits", "vueltas", "mapa"]
          : ["resumen", "zonas", "vueltas", "mapa"];

  const tabAvailable: Record<TabKey, boolean> = {
    resumen: true,
    zonas: hasZonesTab,
    splits: hasSplitsTab,
    vueltas: hasVueltasTab,
    mapa: hasMapaTab,
  };

  const availableTabs = orderByDiscipline.filter((k) => tabAvailable[k]);

  const rawTab = (await searchParams).tab;
  const requested = (rawTab ?? "resumen") as TabKey;
  const activeTab: TabKey = availableTabs.includes(requested)
    ? requested
    : "resumen";

  // Visibilidad por pestaña: por debajo de 1024px solo se ve la sección de la
  // pestaña activa; a partir de ahí se ve TODO, porque en escritorio no hay
  // pestañas (la barra lleva `lg:hidden`) y el documento se reparte en filas.
  //
  // Ojo al escribir JSX con esto: `tabClass` mete `block`/`hidden`, y `cn` es
  // `twMerge`, así que si la misma cadena de clases trae además un `grid` o un
  // `flex` sin prefijo, twMerge se queda con el último y el otro no llega nunca
  // al navegador. La regla de la pantalla es tenerlos separados: la visibilidad
  // en un elemento, la maqueta en otro (o con prefijo `sm:`/`lg:`, que twMerge
  // no cruza con las clases sin prefijo).
  const tabClass = (k: TabKey) =>
    cn(activeTab === k ? "block" : "hidden", "lg:block");

  const tabHref = (k: TabKey) =>
    k === "resumen"
      ? `/strava/actividad/${activity.id}`
      : `/strava/actividad/${activity.id}?tab=${k}`;

  return (
    /* `<Page>` sustituye al `mx-auto w-full max-w-3xl px-4 py-6` de siempre, y
     * `.documento` es la rejilla que convierte lo que había —un documento
     * apilado en 736px— en una pantalla de escritorio. El porqué de cada clase
     * de `strava.module.css` está escrito allí; aquí solo van las decisiones
     * que son de ESTA pantalla y no del CSS.
     *
     * LA DECISIÓN DE FONDO: las pestañas siguen apagadas en escritorio
     * ────────────────────────────────────────────────────────────────
     * Se ha mantenido lo que `tabClass` ya hacía (`lg:block` a todas las
     * secciones, `lg:hidden` a la barra de pestañas) y no porque estuviera bien
     * —el diagnóstico era exacto: el monitor recibía MENOS estructura que el
     * teléfono— sino porque el defecto no eran las pestañas apagadas, era que
     * al apagarlas no se ponía nada en su lugar. Quien abre el detalle de un
     * entreno en un monitor viene a verlo entero y a comparar la gráfica con
     * los intervalos y las zonas con el clima; y cada pestaña de aquí es una
     * navegación de servidor con `?tab=`, o sea que en escritorio esconder
     * contenido cuesta un viaje de ida y vuelta a cambio de nada.
     *
     * Lo que sí cambia es que el documento deja de ser una columna: seis filas
     * que emparejan lo que se explica junto —el clima con las zonas, la gráfica
     * con sus intervalos, la tabla de vueltas con las mejores marcas— y un muro
     * único de fichas donde antes había dos rejillas con su fila huérfana.
     */
    <Page>
      <div className={styles.documento}>
        <Link
          href="/strava"
          className={cn(
            "mb-4 inline-flex items-center gap-1 text-sm text-[color:var(--color-fg-muted)] transition-colors duration-150 hover:text-[color:var(--color-fg)]",
            styles.volver,
          )}
        >
          <ArrowLeft className="size-4" aria-hidden />
          Volver
        </Link>

        {/* Cabecera */}
        <Card className="mb-6 p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div
              className={`flex size-14 shrink-0 items-center justify-center rounded-xl ${sportBg}`}
            >
              <SportIcon
                discipline={cfg.discipline}
                className={`size-7 ${sportColor}`}
                aria-hidden
              />
            </div>
            <div className="flex flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="neutral">{sportLabel(activity.sport_type)}</Badge>
                {activity.trainer && (
                  <Badge tone="neutral">
                    <Home className="size-3" aria-hidden /> Indoor
                  </Badge>
                )}
                {activity.commute && (
                  <Badge tone="neutral">
                    <Briefcase className="size-3" aria-hidden /> Commute
                  </Badge>
                )}
                {activity.suffer_score != null && (
                  <Badge tone="danger">
                    <Flame className="size-3" aria-hidden /> Sufrimiento{" "}
                    {activity.suffer_score}
                  </Badge>
                )}
                {cfg.discipline === "ciclismo" &&
                  activity.device_watts === false && (
                    <Badge
                      tone="neutral"
                      title="Potencia estimada sin medidor real"
                    >
                      <Bolt className="size-3" aria-hidden /> Potencia estimada
                    </Badge>
                  )}
                {isOpenWater && (
                  <Badge tone="info" title="Nado con GPS (sin piscina)">
                    <Waves className="size-3" aria-hidden /> Aguas abiertas
                  </Badge>
                )}
              </div>
              <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-[color:var(--color-fg)] sm:text-2xl">
                {activity.name ?? "Actividad sin nombre"}
              </h1>
              <p className="text-xs text-[color:var(--color-fg-muted)]">
                {formatDateLong(fechaParaMostrar)}
                {!activity.sin_hora && <> · {formatTimeShort(activity.start_date_local)}</>}
                {activity.device_name && <> · {activity.device_name}</>}
                <> · Vía {origen}</>
                {cfg.showSwimLengths && activity.pool_length && (
                  <> · Piscina {Math.round(activity.pool_length)}m</>
                )}
              </p>
            </div>
          </div>
          {activity.description && (
            /* `medidaDesc` acota la línea a 60ch en escritorio: es el único
               texto seguido de la pantalla y sin tope se lleva los 1376px del
               lienzo, ~215 caracteres por línea contra los 90 que fija el
               contrato. */
            <p
              className={cn(
                "mt-4 whitespace-pre-wrap rounded-md bg-[color:var(--color-surface-2)] px-3 py-2 text-sm text-[color:var(--color-fg-muted)]",
                styles.medidaDesc,
              )}
            >
              {activity.description}
            </p>
          )}
        </Card>

        {/* Tabs (solo mobile / < lg).

            El `-mx-6 px-6` de tablet no es simetría por gusto: la barra se
            sangra en negativo para llegar a los bordes del lienzo, y el lienzo
            dejó de tener 16px de relleno a partir de 640 —`<Page>` pone 24—, así
            que con el `-mx-4` de siempre se quedaba 8px corta por cada lado y la
            línea inferior no llegaba al borde. */}
        {availableTabs.length > 1 && (
          <nav
            className="sticky top-0 z-10 mb-4 -mx-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-bg)]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
            aria-label="Secciones de la actividad"
          >
            <div className="flex gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden">
              {availableTabs.map((k) => {
                const isActive = k === activeTab;
                return (
                  <Link
                    key={k}
                    href={tabHref(k)}
                    scroll={false}
                    prefetch={false}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "shrink-0 whitespace-nowrap px-3 py-2 text-sm transition-colors duration-150 border-b-2",
                      isActive
                        ? "border-[color:var(--color-brand)] font-medium text-[color:var(--color-fg)]"
                        : "border-transparent text-[color:var(--color-fg-muted)] hover:text-[color:var(--color-fg)]",
                    )}
                  >
                    {TAB_LABELS[k]}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        {/* Mapa si aplica → tab "Mapa".

            Se queda a fila entera y no emparejado con nada: es la única pieza de
            la pantalla que gana de verdad con el monitor, y su altura de 460px
            en escritorio está calibrada contra el lienzo completo (1136px a
            1440 de ventana ⇒ 2,5:1, la relación en la que una traza urbana deja
            de aplastarse). Meterlo en media fila lo devolvería a la rendija que
            era. */}
        {showMap && (
          <div className={cn("mb-6", tabClass("mapa"))}>
            <ActivityMap polyline={activity.map_polyline} />
          </div>
        )}

        {/* EL MURO DE FICHAS — las principales (siempre visibles) y las
            secundarias (pestaña "Resumen") en una sola rejilla a partir de
            1024px. El mecanismo y la cuenta de la fila huérfana están en
            `.fichas` (strava.module.css); aquí basta con saber que las dos
            <section> de dentro no se tocan y que el envoltorio no lleva margen
            —el `mb-6` tiene que seguir viviendo en la sección que lleva el
            `hidden` de la pestaña, o una sección oculta dejaría aire fantasma
            en el teléfono—. */}
        <div className={styles.fichas}>
          {/* Tiles principales — SIEMPRE visibles (no tabbed) */}
          <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile icon={MapPin} label="Distancia" value={formatDistance(activity.distance_m)} primary />
            <Tile icon={Clock} label="Tiempo móvil" value={formatDuration(activity.moving_time_s)} primary />
            <Tile
              icon={Gauge}
              label={intensityLabel(cfg.discipline)}
              value={formatIntensity(activity.average_speed_ms, cfg.discipline)}
              primary
            />
            {cfg.showElevation ? (
              <Tile
                icon={Mountain}
                label="Desnivel+"
                value={formatElevation(activity.total_elevation_gain)}
                primary
              />
            ) : cfg.showSwimLengths && !isOpenWater ? (
              <Tile
                icon={Waves}
                label="Largos"
                value={lengthsCount != null ? String(lengthsCount) : "—"}
                primary
              />
            ) : (
              <Tile
                icon={Flame}
                label="Calorías"
                value={formatCalories(activity.calories)}
                primary
              />
            )}
          </section>

          {/* Tiles secundarias → tab "Resumen".

              EL `sm:grid` NO SOBRA, y esta es la historia: `cn` es `twMerge`, y
              `twMerge` resuelve el conflicto entre el `grid` de esta lista y el
              `block`/`hidden` que le añade `tabClass` quedándose con el último
              — o sea que el `grid` de aquí NUNCA ha llegado al navegador y estas
              fichas llevan desde siempre apiladas a una por fila, a cualquier
              ancho, mientras las principales de arriba iban a dos columnas. Es
              un fallo real, pero arreglarlo de frente (separar la visibilidad
              del display) movería el teléfono, y el teléfono no se toca en esta
              obra. `sm:grid` lleva prefijo, así que `twMerge` no lo cruza con el
              `block` sin prefijo y sobrevive: por debajo de 640 queda
              exactamente lo de hoy, de 640 a 1023 vuelven las cuatro columnas
              que esta línea siempre quiso, y de 1024 para arriba manda `.fichas`
              con su `display: contents`. Queda anotado para quien decida tocar
              la línea base del móvil. */}
          <section
            className={cn(
              "mb-6 grid grid-cols-2 gap-3 sm:grid sm:grid-cols-4",
              tabClass("resumen"),
            )}
          >
            {activity.elapsed_time_s != null &&
              activity.elapsed_time_s !== activity.moving_time_s && (
                <Tile
                  icon={Clock}
                  label="Tiempo total"
                  value={formatDuration(activity.elapsed_time_s)}
                />
              )}
            {cfg.showMaxSpeed && activity.max_speed != null && (
              <Tile
                icon={Gauge}
                label={cfg.discipline === "carrera" ? "Ritmo máx" : "Vel. máx"}
                value={
                  cfg.discipline === "carrera"
                    ? formatIntensity(activity.max_speed, cfg.discipline)
                    : formatSpeed(activity.max_speed)
                }
              />
            )}
            {activity.has_heartrate && (
              <>
                <Tile icon={Heart} label="FC media" value={formatHR(activity.average_heartrate)} />
                <Tile icon={Heart} label="FC máxima" value={formatHR(activity.max_heartrate)} />
              </>
            )}
            {showPower && (
              <>
                <Tile icon={Zap} label="Potencia media" value={formatPower(activity.average_watts)} />
                {activity.weighted_average_watts != null && (
                  <Tile
                    icon={Zap}
                    label="Potencia norm."
                    value={formatPower(activity.weighted_average_watts)}
                  />
                )}
                {activity.max_watts != null && (
                  <Tile icon={Zap} label="Potencia máx" value={formatPower(activity.max_watts)} />
                )}
                {activity.kilojoules != null && (
                  <Tile
                    icon={Zap}
                    label="Trabajo"
                    value={`${Math.round(activity.kilojoules)} kJ`}
                  />
                )}
              </>
            )}
            {cfg.cadenceKind != null && cadenceValue != null && (
              <Tile
                icon={RotateCw}
                label={cadenceLabel(cfg.cadenceKind)}
                value={formatCadence(cadenceValue, cfg.cadenceKind)}
              />
            )}
            {cfg.showSwimLengths && swolfAvg != null && (
              <Tile icon={Activity} label="SWOLF medio" value={String(swolfAvg)} />
            )}
            {!cfg.showSwimLengths && cfg.showElevation && activity.calories != null && (
              <Tile icon={Flame} label="Calorías" value={formatCalories(activity.calories)} />
            )}
          </section>
        </div>

        {/* Lo que TrainingPeaks aporta además de las cifras: RPE, sensación y
            comentarios (si los hay), y, si la sesión solo llega por allí, el
            aviso de por qué no hay hora ni gráficas. Pestaña «Resumen». */}
        {activity.sin_hora && (
          <div className={cn("mb-6", tabClass("resumen"))}>
            <AvisoSoloTrainingPeaks />
          </div>
        )}
        {hayNotasDeTrainingPeaks(notasTp) && (
          <div className={cn("mb-6", tabClass("resumen"))}>
            <NotasDeTrainingPeaksCard notas={notasTp} />
          </div>
        )}

        {/* CLIMA + ZONAS — comparten fila en escritorio, con el clima en la
            columna estrecha (1fr) y las zonas en la ancha (2fr).

            El orden del DOM es el del móvil y no se toca: el clima pertenece a
            la pestaña "Resumen" y las zonas a la pestaña "Zonas". Da la
            casualidad de que el orden bueno para el teléfono es el inverso del
            bueno para el monitor —el clima es una tarjeta compacta calibrada
            para 358px y las zonas son las que quieren sitio—, y de ahí que la
            clase sea `parejaInversa` y no `pareja`. Los cuatro casos (los dos,
            uno, el otro, ninguno) los resuelve el CSS; aquí no hay ni una rama.

            El `consulta` de fuera es lo que convierte esta caja en contenedor
            consultable: la fila se parte según lo que mida ELLA (1044px), no
            según lo que mida la ventana, y el porqué de ese número está en
            `.pareja` — se midió en pantalla que partir a 1024 dejaba la tarjeta
            de clima en 232px con las etiquetas solapadas.

            `null` sin captura (rodillo, piscina, actividad anterior a que se
            empezara a guardar el clima): el propio componente no pinta nada. */}
        <div className={styles.consulta}>
          <div className={styles.parejaInversa}>
            {clima && (
              <div className={cn("mb-6", tabClass("resumen"))}>
                <ActivityWeather weather={clima} />
              </div>
            )}

            {/* Zonas (FC + potencia) → tab "Zonas".

                EL `lg:grid` VA DESPUÉS DE `tabClass` A PROPÓSITO: `cn` es
                `twMerge` y ante dos utilidades de `display` con el MISMO
                prefijo se queda con la última. El `grid` sin prefijo que había
                aquí lo pisaba el `block`/`hidden` de la pestaña, así que estas
                dos tarjetas nunca han llegado a repartirse en dos columnas —ni
                en escritorio, donde el `lg:grid-cols-2` no tenía rejilla sobre
                la que actuar—. Poniendo el `lg:grid` detrás, gana él sobre el
                `lg:block` y la fila de zonas funciona; y como lleva prefijo, el
                teléfono no se entera de nada. */}
            {(detail?.hr_zone_buckets?.length ||
              detail?.power_zone_buckets?.length) && (
              <div
                className={cn(
                  "mb-6 grid-cols-1 gap-3",
                  tabClass("zonas"),
                  "lg:grid lg:grid-cols-2",
                  styles.ancha,
                )}
              >
                {detail.hr_zone_buckets && detail.hr_zone_buckets.length > 0 && (
                  <ZoneBars
                    buckets={detail.hr_zone_buckets}
                    kind="hr"
                    title="Tiempo en zonas de FC"
                  />
                )}
                {cfg.showPower &&
                  detail.power_zone_buckets &&
                  detail.power_zone_buckets.length > 0 && (
                    <ZoneBars
                      buckets={detail.power_zone_buckets}
                      kind="power"
                      title="Tiempo en zonas de potencia"
                    />
                  )}
              </div>
            )}
          </div>
        </div>

        {/* GRÁFICA DE SERIES + INTERVALOS DETECTADOS → tab "Zonas".

            Es la fila donde la regla del techo de 760px deja de ser una
            limitación y pasa a ser una maqueta: la gráfica no puede crecer (SVG
            de viewBox 720 sin `ResizeObserver`; soltada a 1400px pasa de 224 a
            451px de alto con la fuente del eje a 25px), así que en un lienzo de
            1136-1376px sobraba un tercio de fila. Ese tercio es exactamente
            donde cabe la lista de intervalos que la propia gráfica marca con sus
            `markers`: se leen juntas o no se leen.

            El umbral es de CONTENEDOR y no de ventana, y el porqué está en
            `.parejaSerie`. La cinta de cumplimiento va DENTRO de la celda de la
            gráfica —describe el mismo eje de tiempo, no puede acabar en otra
            columna—; de ahí el div que las agrupa. */}
        {detail?.streams && (
          <div className={cn("mb-6", tabClass("zonas"), styles.consulta)}>
            <div className={styles.parejaSerie}>
              <div>
                <StreamsChart
                  streams={detail.streams}
                  overlay={overlay.length > 0 ? overlay : undefined}
                  discipline={cfg.discipline}
                  markers={
                    intervalMarkers.length > 0 ? intervalMarkers : undefined
                  }
                />
                {overlay.length > 0 && (
                  <ComplianceRibbon
                    overlay={overlay}
                    streams={detail.streams}
                    discipline={cfg.discipline}
                  />
                )}
              </div>
              {autoIntervals.length > 0 && (
                <div className="mt-3">
                  <AutoIntervalsList
                    intervals={autoIntervals}
                    discipline={cfg.discipline}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Largos de natación → tab "Splits" */}
        {cfg.showSwimLengths && swimLengths.length > 0 && (
          <div className={cn("mb-6", tabClass("splits"))}>
            <SwimLengths rows={swimLengths} />
          </div>
        )}

        {/* Aguas abiertas: métricas GPS en vez de largos → tab "Splits" */}
        {isOpenWater && (
          <div className={cn("mb-6", tabClass("splits"))}>
            <SwimOpenWater
              distanceM={activity.distance_m}
              movingTimeS={activity.moving_time_s}
              avgSpeedMs={activity.average_speed_ms}
              avgHr={activity.has_heartrate ? activity.average_heartrate : null}
            />
          </div>
        )}

        {/* Splits por km → tab "Splits". A fila entera: es una tabla, y una
            tabla es de las pocas piezas que convierte ancho en información
            (más columnas visibles sin scroll horizontal). */}
        {cfg.showSplitsKm && detail?.splits_metric && detail.splits_metric.length > 0 && (
          <div className={cn("mb-6", tabClass("splits"))}>
            <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
              Splits por km
            </h3>
            <SplitsTable splits={detail.splits_metric} />
          </div>
        )}

        {/* VUELTAS + MEJORES MARCAS — la tabla manda (2fr) y las seis fichas de
            marcas acompañan (1fr). Las dos son de la pestaña "Vueltas", están
            pegadas en el DOM y se miran juntas: cuál fue la vuelta buena y qué
            récord cayó. Sueltas, las marcas son seis fichas de una línea que a
            1376px se estiran a 450px cada una.

            El `consulta` de fuera, otra vez, es para que el reparto lo decida
            esta caja y no la ventana: por debajo de 1044px las marcas se quedan
            sin sitio y se apilan enteras, que es lo correcto. */}
        <div className={styles.consulta}>
          <div className={styles.pareja}>
            {cfg.showLaps &&
              detail?.laps &&
              detail.laps.length > 1 &&
              !cfg.showSwimLengths && (
                <div className={cn("mb-6", tabClass("vueltas"))}>
                  <LapsTable
                    laps={detail.laps as LapRow[]}
                    discipline={cfg.discipline}
                    title={`Vueltas (${detail.laps.length})`}
                  />
                </div>
              )}

            {cfg.showBestEfforts &&
              detail?.best_efforts &&
              detail.best_efforts.length > 0 && (
                <div className={cn("mb-6", tabClass("vueltas"))}>
                  <BestEfforts efforts={detail.best_efforts} />
                </div>
              )}
          </div>
        </div>

        {/* ACCIONES DE PANTALLA — últimas en el DOM, arriba a la derecha en
            escritorio.

            En el teléfono este es su sitio: el pulgar llega al final del
            documento y ahí están. En un monitor el final del documento está
            detrás de una gráfica y tres tablas, o sea en ninguna parte. La
            cabecera pegada del shell no tiene API para acciones de pantalla
            —hueco conocido, PRIMITIVAS §4— y no se inventa una; la rejilla de
            `.documento` las coloca en la primera fila sin moverlas del DOM, que
            además deja el orden de tabulación donde estaba. */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            styles.acciones,
          )}
        >
          {stravaUrl && (
            <a
              href={stravaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-[color:var(--color-brand)] px-6 text-base font-medium text-white transition-colors duration-150 hover:bg-[color:var(--color-brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-2"
            >
              Ver en Strava
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          {intervalsUrl && (
            <a
              href={intervalsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-[color:var(--color-border)] px-6 text-base font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-2"
            >
              Ver en intervals.icu
              <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          {activity.strava_id != null && (
            <form action={`/api/strava/activity/${activity.strava_id}/sync`} method="POST">
              <Button type="submit" variant="outline" size="lg" formAware>
                <RefreshCcw className="size-4" aria-hidden />
                Re-sincronizar
              </Button>
            </form>
          )}
        </div>
      </div>
    </Page>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  primary,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  primary?: boolean;
}) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <Icon
        className="size-4 text-[color:var(--color-fg-subtle)]"
        aria-hidden
      />
      <span
        className={
          primary
            ? "mt-0.5 text-2xl font-semibold tabular-nums text-[color:var(--color-fg)]"
            : "mt-0.5 text-base tabular-nums text-[color:var(--color-fg)]"
        }
      >
        {value}
      </span>
      <span className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
        {label}
      </span>
    </Card>
  );
}

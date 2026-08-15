import Link from "next/link";
import { notFound } from "next/navigation";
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
import { getAthleteThresholds } from "@/lib/strava/metrics-sql";
import { comoRegistroClima } from "@/lib/strava/weather-view";
import { requireAthlete } from "@/lib/auth";
import {
  isValidStructure,
  type WorkoutStructure,
} from "@/lib/workouts/structure";
import { LapsTable, type LapRow } from "@/components/strava/laps-table";
import { SwimLengths } from "@/components/strava/swim-lengths";
import { SwimOpenWater } from "@/components/strava/swim-open-water";
import type { ZoneBucket } from "@/lib/strava/zones";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SportIcon, SPORT_BG, SPORT_COLOR } from "@/components/icons/sport";

interface ActivityFull {
  id: number;
  name: string | null;
  sport_type: string | null;
  start_date_local: string;
  distance_m: number | null;
  moving_time_s: number | null;
  elapsed_time_s: number | null;
  total_elevation_gain: number | null;
  average_speed_ms: number | null;
  max_speed: number | null;
  average_cadence: number | null;
  average_swim_cadence: number | null;
  pool_length: number | null;
  device_watts: boolean | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  average_watts: number | null;
  weighted_average_watts: number | null;
  max_watts: number | null;
  kilojoules: number | null;
  calories: number | null;
  has_heartrate: boolean | null;
  trainer: boolean | null;
  commute: boolean | null;
  description: string | null;
  suffer_score: number | null;
  device_name: string | null;
  map_polyline: string | null;
  matched_assignment_id: string | null;
  /**
   * `unknown` a propósito: `database.types.ts` todavía no conoce esta
   * columna (ver la nota grande en `lib/strava/weather-capture.ts`), así que
   * el `select` de abajo la trae igualmente pero sin tipar. Se valida con
   * `comoRegistroClima` antes de tratarla como `RegistroClimaActividad`.
   */
  weather: unknown;
}

interface DetailRow {
  hr_zone_buckets: ZoneBucket[] | null;
  power_zone_buckets: ZoneBucket[] | null;
  splits_metric: SplitMetric[] | null;
  best_efforts: BestEffort[] | null;
  streams: CompactStreams | null;
  laps: LapRow[] | null;
}

async function fetchActivity(id: number): Promise<ActivityFull | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("strava_activities")
    .select(
      "id, name, sport_type, start_date_local, distance_m, moving_time_s, elapsed_time_s, " +
        "total_elevation_gain, average_speed_ms, max_speed, average_cadence, " +
        "average_swim_cadence, pool_length, device_watts, " +
        "average_heartrate, max_heartrate, average_watts, weighted_average_watts, " +
        "max_watts, kilojoules, calories, has_heartrate, trainer, commute, " +
        "description, suffer_score, device_name, map_polyline, matched_assignment_id, weather",
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data as unknown as ActivityFull;
}

/**
 * Carga la `WorkoutStructure` del entreno emparejado con esta actividad
 * (vía `strava_activities.matched_assignment_id` → `workout_assignments.workout_id`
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
  const { data } = await supabase
    .from("workout_assignments")
    .select("workouts ( structure )")
    .eq("id", matchedAssignmentId)
    .maybeSingle();
  const structure = (data as { workouts: { structure: unknown } | null } | null)
    ?.workouts?.structure;
  return isValidStructure(structure) ? (structure as WorkoutStructure) : null;
}

async function fetchDetail(id: number): Promise<DetailRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("strava_activity_details")
    .select(
      "hr_zone_buckets, power_zone_buckets, splits_metric, best_efforts, streams, laps",
    )
    .eq("activity_id", id)
    .maybeSingle();
  return (data as unknown as DetailRow) ?? null;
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
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  // Lanzamos fetchActivity y fetchDetail en paralelo (son independientes). Si
  // no llega detail, hacemos el fallback `fetchAndStoreActivityDetail` de forma
  // secuencial — ese path es excepcional y necesita el resultado.
  const [firstActivity, firstDetail] = await Promise.all([
    fetchActivity(numericId),
    fetchDetail(numericId),
  ]);
  if (!firstActivity) notFound();

  let activity: ActivityFull = firstActivity;
  let detail: DetailRow | null = firstDetail;

  if (!detail) {
    const r = await fetchAndStoreActivityDetail(numericId);
    if (r.ok) {
      const [refetchedActivity, refetchedDetail] = await Promise.all([
        fetchActivity(numericId),
        fetchDetail(numericId),
      ]);
      activity = refetchedActivity ?? activity;
      detail = refetchedDetail;
    }
  }

  const cfg = getSportConfig(activity.sport_type);
  const stravaUrl = `https://www.strava.com/activities/${activity.id}`;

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
  const physiology = await getAthleteThresholds(
    await createClient(),
    athlete.id,
  );
  const autoIntervals = detail?.streams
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

  // Helpers para clases responsive: en `< lg` solo se ve el tab activo;
  // en `≥ lg` todo está apilado vertical como antes.
  const tabClass = (k: TabKey) =>
    cn(activeTab === k ? "block" : "hidden", "lg:block");

  const tabHref = (k: TabKey) =>
    k === "resumen"
      ? `/strava/actividad/${activity.id}`
      : `/strava/actividad/${activity.id}?tab=${k}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <Link
        href="/strava"
        className="mb-4 inline-flex items-center gap-1 text-sm text-[color:var(--color-fg-muted)] transition-colors duration-150 hover:text-[color:var(--color-fg)]"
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
              {cfg.discipline === "ciclismo" && activity.device_watts === false && (
                <Badge tone="neutral" title="Potencia estimada sin medidor real">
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
              {formatDateLong(activity.start_date_local)} ·{" "}
              {formatTimeShort(activity.start_date_local)}
              {activity.device_name && <> · {activity.device_name}</>}
              {cfg.showSwimLengths && activity.pool_length && (
                <> · Piscina {Math.round(activity.pool_length)}m</>
              )}
            </p>
          </div>
        </div>
        {activity.description && (
          <p className="mt-4 whitespace-pre-wrap rounded-md bg-[color:var(--color-surface-2)] px-3 py-2 text-sm text-[color:var(--color-fg-muted)]">
            {activity.description}
          </p>
        )}
      </Card>

      {/* Tabs (solo mobile / < lg) */}
      {availableTabs.length > 1 && (
        <nav
          className="sticky top-0 z-10 mb-4 -mx-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-bg)]/95 px-4 py-2 backdrop-blur lg:hidden"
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

      {/* Mapa si aplica → tab "Mapa" */}
      {showMap && (
        <div className={cn("mb-6", tabClass("mapa"))}>
          <ActivityMap polyline={activity.map_polyline} />
        </div>
      )}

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

      {/* Tiles secundarias → tab "Resumen" */}
      <section
        className={cn(
          "mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4",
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

      {/* Clima → tab "Resumen". `null` sin captura (rodillo, piscina, actividad
          anterior a la captura): el propio componente no pinta nada entonces. */}
      {clima && (
        <div className={cn("mb-6", tabClass("resumen"))}>
          <ActivityWeather weather={clima} />
        </div>
      )}

      {/* Zonas (FC + potencia) → tab "Zonas" */}
      {(detail?.hr_zone_buckets?.length || detail?.power_zone_buckets?.length) && (
        <div
          className={cn(
            "mb-6 grid grid-cols-1 gap-3 lg:grid-cols-2",
            tabClass("zonas"),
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

      {/* Gráfica de evolución → tab "Zonas" */}
      {detail?.streams && (
        <div className={cn("mb-6", tabClass("zonas"))}>
          <StreamsChart
            streams={detail.streams}
            overlay={overlay.length > 0 ? overlay : undefined}
            discipline={cfg.discipline}
            markers={intervalMarkers.length > 0 ? intervalMarkers : undefined}
          />
          {overlay.length > 0 && (
            <ComplianceRibbon
              overlay={overlay}
              streams={detail.streams}
              discipline={cfg.discipline}
            />
          )}
          {autoIntervals.length > 0 && (
            <div className="mt-3">
              <AutoIntervalsList
                intervals={autoIntervals}
                discipline={cfg.discipline}
              />
            </div>
          )}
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

      {/* Splits por km → tab "Splits" */}
      {cfg.showSplitsKm && detail?.splits_metric && detail.splits_metric.length > 0 && (
        <div className={cn("mb-6", tabClass("splits"))}>
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
            Splits por km
          </h3>
          <SplitsTable splits={detail.splits_metric} />
        </div>
      )}

      {/* Vueltas del dispositivo → tab "Vueltas" */}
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

      {/* Mejores marcas → tab "Vueltas" */}
      {cfg.showBestEfforts && detail?.best_efforts && detail.best_efforts.length > 0 && (
        <div className={cn("mb-6", tabClass("vueltas"))}>
          <BestEfforts efforts={detail.best_efforts} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={stravaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-[color:var(--color-brand)] px-6 text-base font-medium text-white transition-colors duration-150 hover:bg-[color:var(--color-brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-brand)] focus-visible:ring-offset-2"
        >
          Ver en Strava
          <ExternalLink className="size-4" aria-hidden />
        </a>
        <form action={`/api/strava/activity/${activity.id}/sync`} method="POST">
          <Button type="submit" variant="outline" size="lg" formAware>
            <RefreshCcw className="size-4" aria-hidden />
            Re-sincronizar
          </Button>
        </form>
      </div>
    </div>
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

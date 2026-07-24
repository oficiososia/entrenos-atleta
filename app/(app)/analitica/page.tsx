import { Suspense } from "react";
import Link from "next/link";
import {
  BarChart3,
  Activity,
  TrendingUp,
  Trophy,
  LineChart,
  Sigma,
  Zap,
} from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  getZonesAggregateForAthlete,
  getMmpForAthlete,
  getBestEffortsForAthlete,
  getRunPowerForAthlete,
  getAthleteTotalsForAthlete,
} from "@/lib/strava/cached-queries";
import { getAthleteThresholds } from "@/lib/strava/metrics-sql";
import { fitPowerDurationModel } from "@/lib/strava/power-duration";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import type { ZoneMetric } from "@/lib/strava/zones-aggregate";
import { ZonesAggregateChart } from "@/components/strava/zones-aggregate-chart";
import { MmpCurveChart } from "@/components/strava/mmp-curve-chart";
import { PaceCurveChart } from "@/components/strava/pace-curve-chart";
import { PowerDurationCurve } from "@/components/strava/power-duration-curve";
import { ZoneBars } from "@/components/strava/zone-bars";
import { TotalsByDiscipline } from "@/components/strava/totals-by-discipline";
import {
  ZonesAggregateControls,
  type MetricKey,
  type RangeKey,
  type SportFilterKey,
} from "@/components/strava/zones-aggregate-controls";

function parseRange(v: string | undefined): RangeKey {
  switch (v) {
    case "7":
      return 7;
    case "90":
      return 90;
    case "9999":
      return 9999;
    case "30":
    default:
      return 30;
  }
}

function parseMetric(v: string | undefined): MetricKey {
  if (v === "power" || v === "pace" || v === "hr") return v;
  return "hr";
}

function parseSport(v: string | undefined): SportFilterKey {
  if (v === "carrera" || v === "ciclismo" || v === "natacion" || v === "all") {
    return v;
  }
  return "all";
}

function sportToDisciplineKey(s: SportFilterKey): DisciplineCode | "all" {
  return s === "all" ? "all" : s;
}

/** Banner si la combinación métrica × deporte no aplica (potencia en swim, etc.). */
function incompatibilityNotice(
  metric: MetricKey,
  sport: SportFilterKey,
): string | null {
  if (metric === "power" && sport === "natacion") {
    return "Strava no expone zonas de potencia en natación.";
  }
  if (metric === "power" && sport === "carrera") {
    return "Las zonas de potencia en carrera no suelen estar disponibles en Strava.";
  }
  if (metric === "pace") {
    return "El tiempo en zonas de ritmo aún no se persiste. Por ahora muestra 0 actividades.";
  }
  return null;
}

const chartSkeleton = (
  <div className="h-64 animate-pulse rounded-lg bg-[color:var(--color-surface-2)]" />
);

const totalsSkeleton = (
  <div className="h-44 animate-pulse rounded-xl bg-[color:var(--color-surface-2)]" />
);

/* --------------------------------------------------------------------------
 * Async sub-components — stream in after the lighter zones section renders.
 * -------------------------------------------------------------------------- */

/**
 * Totales por disciplina (Strava `GET /athletes/{id}/stats`). Va en Suspense
 * porque sale a la red; si el atleta no tiene Strava conectado no pinta nada.
 */
async function TotalsSection({ athleteId }: { athleteId: string }) {
  const result = await getAthleteTotalsForAthlete(athleteId);
  if (result.state === "disconnected") return null;

  return (
    <section className="mb-6">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        <Sigma className="size-4" aria-hidden />
        Totales por disciplina
      </h2>
      <TotalsByDiscipline result={result} />
    </section>
  );
}

async function MmpSection({
  athleteId,
  compare,
  compareToggleHref,
}: {
  athleteId: string;
  compare: boolean;
  compareToggleHref: string;
}) {
  const supabase = await createClient();
  const [mmp, thresholds] = await Promise.all([
    getMmpForAthlete(athleteId, 90),
    getAthleteThresholds(supabase, athleteId),
  ]);
  const pdcModel = fitPowerDurationModel(mmp.current);

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          <TrendingUp className="size-4" aria-hidden />
          Curva de potencia
        </h2>
        <Link
          href={compareToggleHref}
          scroll={false}
          className="text-[11px] font-medium text-[color:var(--color-brand)] hover:underline"
        >
          {compare ? "Ocultar comparación" : "vs. periodo anterior"}
        </Link>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <MmpCurveChart
            current={mmp.current}
            previous={compare ? mmp.previous : undefined}
          />
          <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
            Últimos 90 días. Solo actividades de ciclismo con datos de
            potencia.
          </p>
        </CardContent>
      </Card>

      <div className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          <LineChart className="size-4" aria-hidden />
          Modelo de potencia
        </h2>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <PowerDurationCurve
              mmp={mmp.current}
              model={pdcModel}
              currentFtp={thresholds.ftpWatts}
            />
            <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
              Modelo Monod-Scherrer P(t) = CP + W&apos;/t ajustado sobre
              esfuerzos de 2–20 min.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

async function BestEffortsSection({ athleteId }: { athleteId: string }) {
  const efforts = await getBestEffortsForAthlete(athleteId, 90);

  return (
    <Card>
      <CardContent className="p-4 sm:p-5">
        <PaceCurveChart efforts={efforts} />
        {efforts.length > 0 && (
          <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
            Mejor tiempo por distancia en los últimos 90 días.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Potencia de carrera (Stryd). Solo aparece si el atleta corre con
 * potenciómetro — si no hay datos, no renderiza nada (sin secciones vacías).
 */
async function RunPowerSection({ athleteId }: { athleteId: string }) {
  const data = await getRunPowerForAthlete(athleteId, 90);
  if (!data.hasPower) return null;

  return (
    <section className="mb-6">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
        <Zap className="size-4" aria-hidden />
        Potencia de carrera (Stryd)
      </h2>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <MmpCurveChart
            current={data.mmp}
            emptyDescription="Sincroniza carreras con potencia (Stryd) para ver tu curva."
          />
          <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
            Últimos 90 días. Solo carreras con potencia —{" "}
            {data.activitiesWithPower}{" "}
            {data.activitiesWithPower === 1 ? "carrera" : "carreras"}.
          </p>
        </CardContent>
      </Card>

      <div className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          <LineChart className="size-4" aria-hidden />
          Modelo de potencia (carrera)
        </h2>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <PowerDurationCurve mmp={data.mmp} model={data.model} sport="running" />
            <p className="mt-3 text-[11px] text-[color:var(--color-fg-subtle)]">
              Modelo Monod-Scherrer P(t) = CP + W&apos;/t ajustado sobre
              esfuerzos de 2–20 min de carrera.
            </p>
          </CardContent>
        </Card>
      </div>

      {data.powerZoneBuckets && data.model && (
        <div className="mt-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            <Zap className="size-4" aria-hidden />
            Zonas de potencia (carrera)
          </h2>
          <ZoneBars
            buckets={data.powerZoneBuckets}
            kind="power"
            title="Tiempo en zonas de potencia"
          />
          <p className="mt-2 text-[11px] text-[color:var(--color-fg-subtle)]">
            Strava no calcula zonas de potencia de carrera. Estas son{" "}
            <strong>estimadas</strong>: anclamos el modelo de zonas a tu mFTP de
            carrera medido ({data.model.mFtp} W) y contamos el tiempo real de tus
            streams.
          </p>
        </div>
      )}
    </section>
  );
}

export default async function AnaliticaPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    metric?: string;
    sport?: string;
    compare?: string;
  }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;

  const range = parseRange(params.range);
  const metric = parseMetric(params.metric);
  const sport = parseSport(params.sport);
  const compare = params.compare === "true" || params.compare === "1";

  const discipline = sportToDisciplineKey(sport);

  // Fetch only zone aggregates eagerly — they are fast (aggregated counts, no streams).
  const data = await getZonesAggregateForAthlete(
    athlete.id,
    range,
    metric as ZoneMetric,
    discipline,
  );

  const showCycling = sport === "ciclismo" || sport === "all";
  const showRunning = sport === "carrera" || sport === "all";

  const notice = incompatibilityNotice(metric, sport);

  // Toggle href for ?compare
  const compareToggleHref = (() => {
    const p = new URLSearchParams();
    p.set("range", String(range));
    p.set("metric", metric);
    p.set("sport", sport);
    if (!compare) p.set("compare", "true");
    return `/analitica?${p.toString()}`;
  })();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <BarChart3
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Analítica
          </h1>
          <p className="text-xs text-[color:var(--color-fg-muted)]">
            Distribución agregada de tu carga por zonas.
          </p>
        </div>
      </header>

      {/* Totales de Strava — red, así que difiere en Suspense */}
      <Suspense fallback={totalsSkeleton}>
        <TotalsSection athleteId={athlete.id} />
      </Suspense>

      {/* Zone aggregates — fast, renders first */}
      <section className="mb-6">
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Tiempo en zonas
        </h2>

        <Card className="mb-4">
          <CardContent className="p-4 sm:p-5">
            <ZonesAggregateControls
              current={{ range, metric, sport }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            {notice && (
              <p className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                {notice}
              </p>
            )}
            {data.activitiesIncluded === 0 ? (
              <EmptyState
                icon={<Activity className="size-6" aria-hidden />}
                title="Sin datos para esta selección"
                description="Cambia el periodo, la métrica o el deporte. Si acabas de conectar Strava, sincroniza para traer los detalles de zonas de tus actividades."
              />
            ) : (
              <>
                <ZonesAggregateChart data={data} metric={metric as ZoneMetric} />
                <p className="mt-4 text-[11px] text-[color:var(--color-fg-subtle)]">
                  Calculado sobre {data.activitiesIncluded}{" "}
                  {data.activitiesIncluded === 1 ? "actividad" : "actividades"}.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* MMP + Power Duration — expensive (stream data), deferred via Suspense */}
      {showCycling && (
        <section className="mb-6">
          <Suspense fallback={chartSkeleton}>
            <MmpSection
              athleteId={athlete.id}
              compare={compare}
              compareToggleHref={compareToggleHref}
            />
          </Suspense>
        </section>
      )}

      {/* Best efforts — expensive (stream data), deferred via Suspense */}
      {showRunning && (
        <section className="mb-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            <Trophy className="size-4" aria-hidden />
            Mejores marcas (carrera)
          </h2>
          <Suspense fallback={chartSkeleton}>
            <BestEffortsSection athleteId={athlete.id} />
          </Suspense>
        </section>
      )}

      {/* Potencia de carrera (Stryd) — se auto-oculta si no hay datos. */}
      {showRunning && (
        <Suspense fallback={chartSkeleton}>
          <RunPowerSection athleteId={athlete.id} />
        </Suspense>
      )}
    </div>
  );
}

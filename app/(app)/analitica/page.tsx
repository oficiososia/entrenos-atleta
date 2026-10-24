import { Suspense } from "react";
import Link from "next/link";
import {
  BarChart3,
  Activity,
  LineChart,
  Sigma,
  Zap,
} from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { leerActividades } from "@/lib/actividades/leer";
import { Page } from "@/components/layout/layouts";
import { Card, CardContent } from "@/components/ui/card";
import chartStyles from "@/components/actividades/actividades.module.css";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getZonesAggregateForAthlete,
  getPicosForAthlete,
  getRunPowerForAthlete,
  getAthleteTotalsForAthlete,
} from "@/lib/actividades/cached-queries";
import { fitPowerDurationModel } from "@/lib/actividades/power-duration";
import { leerPeriodoDePicos, type PeriodoDePicos } from "@/lib/actividades/periodos-de-picos";
import { PicosDelAtleta } from "@/components/analitica/picos-del-atleta";
import { getUmbralesVigentes } from "@/lib/athlete/zones-queries";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { pickDefaultTimeframe, type ZoneMetric } from "@/lib/actividades/zones-aggregate";
import { ZonesAggregateChart } from "@/components/actividades/zones-aggregate-chart";
import { MmpCurveChart } from "@/components/actividades/mmp-curve-chart";
import { PowerDurationCurve } from "@/components/actividades/power-duration-curve";
import { ZoneBars } from "@/components/actividades/zone-bars";
import { TotalsByDiscipline } from "@/components/actividades/totals-by-discipline";
import {
  ZonesAggregateControls,
  type MetricKey,
  type RangeKey,
  type SportFilterKey,
} from "@/components/actividades/zones-aggregate-controls";

/** Solo reconoce valores EXPLÍCITOS; `null` = ausente o irreconocible. */
function parseRangeParam(v: string | undefined): RangeKey | null {
  switch (v) {
    case "7":
      return 7;
    case "30":
      return 30;
    case "90":
      return 90;
    case "9999":
      return 9999;
    default:
      return null;
  }
}

/**
 * Fecha (ISO) de la actividad más reciente del atleta (de cualquier fuente:
 * intervals.icu o TrainingPeaks), o `null` si no tiene ninguna. Solo la más reciente
 * (`limite: 1`) — así elegimos el periodo por defecto sin disparar el agregado de zonas
 * una vez por cada rango candidato (7/30/90/Todo); ver `pickDefaultTimeframe`.
 * La misma fecha también sirve para no confundir, en el estado vacío de
 * abajo, "nada en este filtro" con "nada en absoluto".
 *
 * `ok: false` cuando la consulta FALLA: entonces no se sabe si hay actividades,
 * y la pantalla no puede decir «aún no has sincronizado nada».
 */
async function fetchLastActivityIso(
  athleteId: string,
): Promise<{ ok: true; iso: string | null } | { ok: false }> {
  const supabase = await createClient();
  const lectura = await leerActividades(supabase, {
    athleteIds: [athleteId],
    limite: 1,
  });
  if (!lectura.ok) {
    console.error("[analitica] última actividad", lectura.error);
    return { ok: false };
  }
  return { ok: true, iso: lectura.actividades[0]?.start_date_local ?? null };
}

function parseMetric(v: string | undefined): MetricKey {
  if (v === "power" || v === "hr") return v;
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

/** Aviso si la combinación métrica × deporte no aplica (potencia en natación). */
function incompatibilityNotice(
  metric: MetricKey,
  sport: SportFilterKey,
): string | null {
  if (metric === "power" && sport === "natacion") {
    return "No hay zonas de potencia en natación.";
  }
  return null;
}

const chartSkeleton = (
  <div className="h-64 animate-pulse rounded-lg bg-[color:var(--color-surface-2)]" />
);

/**
 * Silueta de «Totales por disciplina».
 *
 * Tiene el MISMO esqueleto que lo que va a llegar —titulillo, tarjeta y tres
 * bloques de disciplina— porque la versión anterior era una caja de 176 px y
 * la sección real mide 492: al resolverse, empujaba 316 px hacia abajo todo lo
 * que venía después. Medido en 390×844: CLS 0,2175, casi todo por este salto.
 * Un esqueleto que miente sobre su tamaño se percibe peor que no poner ninguno.
 */
const totalsSkeleton = (
  <section className="mb-6" aria-hidden>
    <div className="mb-3 flex items-center gap-2">
      <Skeleton className="size-4 rounded" />
      <Skeleton className="h-4 w-44" />
    </div>
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
        {["nat", "bici", "carrera"].map((d) => (
          <div
            key={d}
            className="rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)]/40 p-3"
          >
            <Skeleton className="mb-2 h-4 w-28" />
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((c) => (
                <div key={c} className="flex min-w-0 flex-col gap-1">
                  <Skeleton className="h-2.5 w-16" />
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          </div>
        ))}
        <Skeleton className="h-3 w-3/4" />
      </CardContent>
    </Card>
  </section>
);

/* --------------------------------------------------------------------------
 * Async sub-components — stream in after the lighter zones section renders.
 * -------------------------------------------------------------------------- */

/**
 * Totales por disciplina, sumados de todas sus actividades. Va en Suspense
 * porque lee el histórico entero.
 */
async function TotalsSection({ athleteId }: { athleteId: string }) {
  const result = await getAthleteTotalsForAthlete(athleteId);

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

/**
 * Las curvas de picos (potencia de bici y ritmo de carrera, `getPicosForAthlete`)
 * y, debajo, el modelo de potencia de los últimos 90 días. «Su FTP» es el
 * VIGENTE, el de sus zonas (el de su entrenador): el modelo compara con lo
 * mismo que enseña /zonas.
 */
async function PicosSection({
  athleteId,
  periodo,
  mostrarBici,
  mostrarCarrera,
}: {
  athleteId: string;
  periodo: PeriodoDePicos;
  mostrarBici: boolean;
  mostrarCarrera: boolean;
}) {
  const supabase = await createClient();
  const athlete = await requireAthlete();
  const [lectura, vigentes] = await Promise.all([
    getPicosForAthlete(athleteId),
    getUmbralesVigentes(
      supabase,
      athleteId,
      typeof athlete.body_weight_kg === "number" && athlete.body_weight_kg > 0
        ? athlete.body_weight_kg
        : null,
    ),
  ]);

  if (!lectura.ok) {
    return (
      <Card className="mb-6">
        <CardContent className="p-4 sm:p-5">
          <p role="alert" className="text-sm text-[color:var(--color-danger-text)]">
            No se pudieron leer tus curvas. Prueba a recargar.
          </p>
        </CardContent>
      </Card>
    );
  }

  const modelo = lectura.modelo.conPotencia > 0 ? lectura.modelo : null;

  return (
    <>
      <PicosDelAtleta
        hoy={lectura.hoy}
        inicial={periodo}
        porPeriodo={lectura.porPeriodo}
        mostrarBici={mostrarBici}
        mostrarCarrera={mostrarCarrera}
      />
      {mostrarBici && modelo ? (
        <section className="mb-6">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            <LineChart className="size-4" aria-hidden />
            Modelo de potencia · 90 días
          </h2>
          <Card>
            <CardContent className="p-4 sm:p-5">
              <PowerDurationCurve
                mmp={modelo.puntos}
                model={fitPowerDurationModel(modelo.puntos)}
                currentFtp={vigentes?.ftpWatts ?? null}
              />
            </CardContent>
          </Card>
        </section>
      ) : null}
    </>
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
          {/* Mismo reparto gráfica/pie que en la curva de ciclismo — ver el
              comentario largo de `CurvaDePotenciaYModelo`
              (components/actividades/curva-de-potencia-y-modelo.tsx). */}
          <div className={chartStyles.consulta}>
            <div className={chartStyles.partidoNota}>
              <MmpCurveChart
                current={data.mmp}
                emptyDescription="Sincroniza carreras con potencia (Stryd) para ver tu curva."
              />
              <p className="text-[11px] text-[color:var(--color-fg-subtle)]">
                Últimos 90 días. Solo carreras con potencia —{" "}
                {data.activitiesWithPower}{" "}
                {data.activitiesWithPower === 1 ? "carrera" : "carreras"}.
              </p>
            </div>
          </div>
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
            La actividad no trae zonas de potencia de carrera. Estas son{" "}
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
    picos?: string;
  }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;

  const metric = parseMetric(params.metric);
  const sport = parseSport(params.sport);
  const periodoPicos = leerPeriodoDePicos(params.picos);

  const discipline = sportToDisciplineKey(sport);

  // Periodo: si viene explícito en la URL (el atleta tocó un chip, o es un
  // enlace compartido) se respeta tal cual — incluye "30" a propósito. Si
  // no viene (aterrizaje en frío en /analitica), se calcula el más corto
  // que SÍ contiene la última actividad conocida, en vez de asumir 30 y
  // enseñar la pantalla estrella de analítica vacía a cualquiera que lleve
  // más de un mes sin sincronizar. `lastActivityIso` solo se pide cuando
  // hace falta (coste: cero consultas extra si el rango ya viene en la URL,
  // una fila si no).
  const explicitRange = parseRangeParam(params.range);
  let lastActivity: Awaited<ReturnType<typeof fetchLastActivityIso>> | undefined;
  let range: RangeKey;
  if (explicitRange != null) {
    range = explicitRange;
  } else {
    lastActivity = await fetchLastActivityIso(athlete.id);
    // Si la consulta falla, el periodo más amplio: es el que no esconde nada.
    range = pickDefaultTimeframe(lastActivity.ok ? lastActivity.iso : null);
  }

  // Fetch only zone aggregates eagerly — they are fast (aggregated counts, no streams).
  const lecturaZonas = await getZonesAggregateForAthlete(
    athlete.id,
    range,
    metric as ZoneMetric,
    discipline,
  );
  const data = lecturaZonas.ok ? lecturaZonas.zonas : null;

  const showCycling = sport === "ciclismo" || sport === "all";
  const showRunning = sport === "carrera" || sport === "all";

  const notice = incompatibilityNotice(metric, sport);

  // Vacío honesto: si de verdad no hay NINGUNA actividad sincronizada (en
  // ningún periodo/deporte/métrica), lo decimos así en vez de sugerir
  // "cambia el filtro", que no arreglaría nada. Reutiliza la consulta de
  // arriba si ya se hizo (rango implícito); si el rango vino explícito y
  // aun así salió vacío, se pregunta ahora — una sola vez, y solo entonces.
  let neverSynced = false;
  if (data && data.activitiesIncluded === 0) {
    if (lastActivity === undefined) {
      lastActivity = await fetchLastActivityIso(athlete.id);
    }
    // Solo se afirma «nunca has sincronizado» si la consulta lo ha DICHO; si
    // ha fallado, se queda el vacío genérico del filtro.
    neverSynced = lastActivity.ok && lastActivity.iso === null;
  }

  return (
    /* `<Page>` en vez del `mx-auto w-full max-w-3xl px-4 py-6` de siempre.
     *
     * Esta ruta era de las que se AHOGABAN: 768px centrados dejaban 336px de
     * canalón muerto por lado a 1440, y dentro, hasta ocho tarjetas en una sola
     * columna. Lo que suelta `<Page>` se reparte de dos maneras distintas según
     * la pieza, y la distinción es la que manda en toda esta pantalla:
     *
     *  · Lo que es HTML —el reparto de tiempo en zonas, sus barras y su
     *    leyenda, los totales por disciplina— crece con el lienzo sin pagar
     *    nada. Ahí ancho es información: la barra apilada gana resolución y la
     *    leyenda pasa de dos columnas a tres.
     *  · Lo que es SVG NO. Todas las gráficas de aquí llevan viewBox y `w-full`
     *    sin `ResizeObserver`, así que no se ensanchan: se escalan enteras,
     *    altura y tipografía incluidas. Cada una lleva su techo de 760px y, en
     *    vez de dejar el resto de la tarjeta vacío, comparte fila con su pie o
     *    con su ficha de datos.
     */
    <Page>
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
            Tus zonas y tus mejores marcas.
          </p>
        </div>
      </header>

      {/* Totales — todo el histórico, así que difiere en Suspense */}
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
            {!data ? (
              <p role="alert" className="text-sm text-[color:var(--color-danger-text)]">
                No se pudo leer tu tiempo en zonas. Prueba a recargar.
              </p>
            ) : data.activitiesIncluded === 0 ? (
              neverSynced ? (
                <EmptyState
                  icon={<Activity className="size-6" aria-hidden />}
                  title="Todavía no hay actividades sincronizadas"
                  description="Esto no depende del periodo, la métrica o el deporte elegidos: todavía no ha llegado ninguna actividad a tu cuenta."
                  action={
                    <Link
                      href="/integraciones"
                      className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
                    >
                      Conectar mi reloj
                    </Link>
                  }
                />
              ) : (
                <EmptyState
                  icon={<Activity className="size-6" aria-hidden />}
                  title="Sin datos para esta selección"
                  description="Prueba con otro periodo, métrica o deporte."
                />
              )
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

      {/* Curvas de picos + modelo: el histórico entero, diferido en Suspense */}
      {(showCycling || showRunning) && (
        <Suspense fallback={<section className="mb-6">{chartSkeleton}</section>}>
          <PicosSection
            athleteId={athlete.id}
            periodo={periodoPicos}
            mostrarBici={showCycling}
            mostrarCarrera={showRunning}
          />
        </Suspense>
      )}

      {/* Potencia de carrera (Stryd) — se auto-oculta si no hay datos. */}
      {showRunning && (
        <Suspense fallback={chartSkeleton}>
          <RunPowerSection athleteId={athlete.id} />
        </Suspense>
      )}
    </Page>
  );
}

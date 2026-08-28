import { Activity, Calendar, Trophy, Route, Mountain } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDistance, formatDuration } from "@/lib/strava/format";

interface PeriodTotals {
  count?: number;
  distance?: number;
  moving_time?: number;
  elevation_gain?: number;
}

export interface AthleteStats {
  recent_run_totals?: PeriodTotals;
  recent_ride_totals?: PeriodTotals;
  recent_swim_totals?: PeriodTotals;
  ytd_run_totals?: PeriodTotals;
  ytd_ride_totals?: PeriodTotals;
  ytd_swim_totals?: PeriodTotals;
  all_run_totals?: PeriodTotals;
  all_ride_totals?: PeriodTotals;
  all_swim_totals?: PeriodTotals;
  biggest_ride_distance?: number | null;
  biggest_climb_elevation_gain?: number | null;
}

function sumPeriod(
  stats: AthleteStats | null | undefined,
  period: "recent" | "ytd" | "all",
): { distance: number; time: number; elev: number; count: number } {
  if (!stats) return { distance: 0, time: 0, elev: 0, count: 0 };
  const k = (
    sport: "run" | "ride" | "swim",
  ): keyof AthleteStats => `${period}_${sport}_totals` as keyof AthleteStats;
  const get = (sport: "run" | "ride" | "swim") =>
    (stats[k(sport)] as PeriodTotals | undefined) ?? {};
  const r = get("run");
  const c = get("ride");
  const s = get("swim");
  return {
    distance: (r.distance ?? 0) + (c.distance ?? 0) + (s.distance ?? 0),
    time: (r.moving_time ?? 0) + (c.moving_time ?? 0) + (s.moving_time ?? 0),
    elev:
      (r.elevation_gain ?? 0) +
      (c.elevation_gain ?? 0) +
      (s.elevation_gain ?? 0),
    count: (r.count ?? 0) + (c.count ?? 0) + (s.count ?? 0),
  };
}

export function AthleteStatsHeader({
  stats,
}: {
  stats: AthleteStats | null;
}) {
  if (!stats) return null;
  const ytd = sumPeriod(stats, "ytd");
  const recent = sumPeriod(stats, "recent");
  const all = sumPeriod(stats, "all");

  const hasExtras =
    stats.biggest_ride_distance != null ||
    stats.biggest_climb_elevation_gain != null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tus totales</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* Los tres periodos se quedan SIEMPRE apilados — el `sm:grid-cols-3`
            que había aquí es viewport, no caja, y esta tarjeta vive dentro de
            la columna de un `<Deck>` (`strava/page.tsx`, junto a
            «Esta semana»). Una columna de Deck mide como mucho ~518px (el
            límite matemático de sus dos columnas antes de que aparezca la
            tercera: `3×340 + 2×16 = 1052`, justo por debajo de eso el reparto
            a dos da `(1051-16)/2 ≈ 517px`) y a partir de 1024 puede bajar
            hasta 340px. El `sm:` no sabe nada de eso: se disparaba por
            VENTANA, así que a 1440 de pantalla partía esta tarjeta en tres
            columnas de ~78px con «90.7 km» roto en dos líneas — MÁS apretado
            que en el teléfono, donde cada periodo tiene toda la fila para
            él. Medido por el auditor el 28-ago.
            Regla del encargo: no se parte en columnas una caja que no llegue
            al ancho de un teléfono (390px). Como esta tarjeta SIEMPRE vive en
            una columna de Deck —nunca a ancho de página—, sus tres periodos
            se quedan apilados sin condición; es la opción "b" de las dos que
            deja el informe, y no hace falta una consulta de contenedor
            porque el otro caso (la tarjeta a ancho de página) no se da hoy en
            ningún sitio de la app. */}
        <div className="grid grid-cols-1 gap-3">
          <PeriodCard icon={Activity} title="4 semanas" data={recent} />
          <PeriodCard icon={Calendar} title="Este año" data={ytd} />
          <PeriodCard icon={Trophy} title="Total" data={all} />
        </div>

        {hasExtras && (
          <div className="flex flex-wrap items-center gap-4 border-t border-[color:var(--color-border-subtle)] pt-3 text-xs text-[color:var(--color-fg-muted)]">
            {stats.biggest_ride_distance != null && (
              <span className="inline-flex items-center gap-1.5">
                <Route className="size-3.5 text-[color:var(--color-fg-subtle)]" aria-hidden />
                Ruta más larga:{" "}
                <strong className="text-[color:var(--color-fg)] tabular-nums">
                  {formatDistance(stats.biggest_ride_distance)}
                </strong>
              </span>
            )}
            {stats.biggest_climb_elevation_gain != null && (
              <span className="inline-flex items-center gap-1.5">
                <Mountain className="size-3.5 text-[color:var(--color-fg-subtle)]" aria-hidden />
                Mayor subida:{" "}
                <strong className="text-[color:var(--color-fg)] tabular-nums">
                  {Math.round(stats.biggest_climb_elevation_gain)} m
                </strong>
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PeriodCard({
  icon: Icon,
  title,
  data,
}: {
  icon: LucideIcon;
  title: string;
  data: { distance: number; time: number; elev: number; count: number };
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)]/40 p-3">
      <Icon
        className="size-5 text-[color:var(--color-brand)]"
        aria-hidden
      />
      <div className="flex flex-col">
        <span className="text-xl font-semibold tabular-nums text-[color:var(--color-fg)]">
          {formatDistance(data.distance)}
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          {title}
        </span>
      </div>
      <span className="text-[11px] tabular-nums text-[color:var(--color-fg-muted)]">
        {formatDuration(data.time)} · {data.count} ent.
      </span>
    </div>
  );
}

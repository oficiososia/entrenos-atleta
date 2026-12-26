import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";

import { EntradaDeGrafica } from "@/components/ui/entra-en-pantalla";
import { ENTRA } from "@/lib/ui/entrada-en-pantalla";
import { SportIcon, SPORT_COLOR } from "@/components/icons/sport";
import { cn } from "@/lib/utils";
import { DISCIPLINE_META, sportToDiscipline } from "@/lib/actividades/discipline";
import { formatDistance } from "@/lib/actividades/format";
import { duracionAlMinuto } from "@/lib/duracion";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import type { DisciplineCode } from "@/lib/workouts/stringify";

import s from "./pantalla.module.css";

export interface ActivityForSummary {
  start_date_local: string;
  sport_type: string | null;
  distance_m: number | null;
  moving_time_s: number | null;
  total_elevation_gain: number | null;
}

/**
 * Devuelve el inicio (lunes 00:00 local) de la semana ISO de la fecha dada.
 */
function startOfWeek(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 dom .. 6 sab
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

interface PerDisciplineTotals {
  count: number;
  time_s: number;
  distance_m: number;
}

export function WeeklySummary({
  activities,
  weekRef,
  marcadasComoHechas = 0,
}: {
  activities: ActivityForSummary[];
  weekRef?: Date;
  /** Sesiones de la semana marcadas como hechas sin actividad del reloj (no son «0»). */
  marcadasComoHechas?: number;
}) {
  // El día de Madrid, a mediodía: el servidor va en UTC y de madrugada aún está en ayer.
  const ref = weekRef ?? new Date(`${hoyEnMadrid()}T12:00:00`);
  const weekStart = startOfWeek(ref);
  const nextWeek = new Date(weekStart);
  nextWeek.setDate(weekStart.getDate() + 7);

  const inWeek = activities.filter((a) => {
    const d = new Date(a.start_date_local);
    return d >= weekStart && d < nextWeek;
  });

  const byDiscipline = new Map<DisciplineCode, PerDisciplineTotals>();
  let totalCount = 0;
  let totalTime = 0;
  let totalElev = 0;

  for (const a of inWeek) {
    totalCount++;
    totalTime += a.moving_time_s ?? 0;
    totalElev += a.total_elevation_gain ?? 0;
    const disc = sportToDiscipline(a.sport_type);
    if (!disc) continue;
    const acc = byDiscipline.get(disc) ?? { count: 0, time_s: 0, distance_m: 0 };
    acc.count++;
    acc.time_s += a.moving_time_s ?? 0;
    acc.distance_m += a.distance_m ?? 0;
    byDiscipline.set(disc, acc);
  }

  const weekRange = `${weekStart.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  })} – ${new Date(nextWeek.getTime() - 1).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  })}`;

  // Una línea, sin caja, sobre el cielo y en su tinta.
  if (totalCount === 0) {
    return (
      <p className="text-[length:var(--fs-4)] font-semibold text-[color:var(--cielo-tx)]">
        {marcadasComoHechas > 0
          ? `Esta semana, ${marcadasComoHechas} ${marcadasComoHechas === 1 ? "sesión marcada" : "sesiones marcadas"} como hecha${marcadasComoHechas === 1 ? "" : "s"}, sin datos del reloj.`
          : "Esta semana, 0 actividades."}
      </p>
    );
  }

  // Distancia máxima entre disciplinas para la barra de progreso comparativa.
  const maxDistance = Math.max(
    ...Array.from(byDiscipline.values()).map((t) => t.distance_m),
    1,
  );

  return (
    // Amanecer: una tarjeta de vidrio sobre el cielo, con su rótulo.
    <section className="vidrio relleno-tarjeta">
      <div className={s.rotuloFila}>
        <h2 className="rotulo">Esta semana</h2>
        <span className={s.aparte}>{weekRange}</span>
      </div>
      <div className="flex flex-col gap-4">
        {/* KPIs principales */}
        <CifrasClave sinMarco aria-label="La semana en cifras" className="-mx-3">
          <CifraClave etiqueta="Entrenos" valor={String(totalCount)} />
          <CifraClave etiqueta="Tiempo" valor={duracionAlMinuto(totalTime)} />
          <CifraClave etiqueta="Desnivel" valor={`${Math.round(totalElev)} m`} />
        </CifrasClave>

        {/* Detalle por disciplina con barra de progreso. Fase 4B: las cifras
            de arriba cuentan (`CifraClave`) y las barras crecen de izquierda
            a derecha la primera vez que se ven (`EntradaDeGrafica`). */}
        <EntradaDeGrafica>
          <ul className="flex flex-col divide-y divide-[color:var(--color-border-subtle)]">
            {Array.from(byDiscipline.entries()).map(([disc, t]) => {
              const meta = DISCIPLINE_META[disc];
              const pct = Math.max(4, (t.distance_m / maxDistance) * 100);
              return (
                <li key={disc} className="flex flex-col gap-1.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex size-6 items-center justify-center"
                        aria-hidden
                      >
                        <SportIcon
                          discipline={disc}
                          className={cn("size-3.5", SPORT_COLOR[disc])}
                        />
                      </span>
                      <span className="text-sm font-medium text-[color:var(--color-fg)]">
                        {meta.label}
                      </span>
                      <span className="text-xs text-[color:var(--color-fg-subtle)]">
                        ×{t.count}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[color:var(--color-fg-muted)]">
                      <span className="font-medium text-[color:var(--color-fg)]">
                        {formatDistance(t.distance_m, disc)}
                      </span>
                      <span className="text-[color:var(--color-border)]">·</span>
                      <span>{duracionAlMinuto(t.time_s)}</span>
                    </div>
                  </div>
                  {/* Barra horizontal proporcional. Mide CUÁNTA distancia, no a
                      qué intensidad, así que va en el neutro de magnitud: la
                      disciplina ya la dicen el icono y su color, y teñir la barra
                      de disciplina hacía competir dos escalas en el mismo sitio. */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-2)]">
                    <div
                      {...ENTRA.barraHorizontal}
                      className="h-full rounded-full bg-data-bar transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </EntradaDeGrafica>
      </div>
    </section>
  );
}

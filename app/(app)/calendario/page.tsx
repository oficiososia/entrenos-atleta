import Link from "next/link";
import {
  Calendar,
  CalendarCheck2,
  CalendarX2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  CircleDot,
  CircleSlash,
  Clock,
  type LucideIcon,
  XCircle,
} from "lucide-react";

import {
  buildMonthGrid,
  fetchCalendarMonth,
  weekTotals,
  type CalendarAssignment,
  type CalendarComplianceKind,
  type CalendarDay,
  type CalendarMonth,
} from "@/lib/athlete/calendar";
import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import { formatDistance, formatDuration } from "@/lib/strava/format";
import { WorkoutProfile } from "@/components/workout-profile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SportIcon, SPORT_COLOR } from "@/components/icons/sport";
import { cn } from "@/lib/utils";

const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

interface ComplianceSwatch {
  label: string;
  icon: LucideIcon;
  /** Borde lateral de la celda / mini-tarjeta del calendario. */
  border: string;
  /** Color del punto/icono — EL MISMO en la celda del calendario y en el
   * icono de la leyenda. */
  text: string;
  /** Fondo + anillo suaves del badge de la leyenda. El texto del badge se
   * queda neutro (ver `tone="neutral"` donde se usa): a 11px, teñir el
   * TEXTO con estos tokens baja el contraste por debajo de AA (p.ej. verde
   * sobre blanco da ~2.3:1, medido igual que en globals.css). El icono, al
   * ser un elemento pequeño/decorativo, sí puede llevar el color pleno. */
  badgeTint: string;
}

/**
 * Fuente ÚNICA de color por estado de cumplimiento. De aquí salen tanto el
 * borde/punto de las celdas del calendario como la leyenda de abajo — antes
 * eran dos listas independientes (esta y el JSX de `<footer>`) que había que
 * sincronizar a mano. Cuando `--color-brand` pasó de naranja a violeta, la
 * leyenda de "Fuera de rango" (que usaba `tone="brand"`) quedó violeta
 * mientras el calendario seguía marcando naranja: la única forma de que eso
 * no vuelva a pasar es que no exista una segunda lista que se pueda olvidar.
 *
 * Cada estado usa su token semántico, igual que `COMPLIANCE_COLOR_VAR` en
 * `components/assignment-card.tsx`. «Fuera de rango» tiene el suyo propio
 * (`--color-offrange`, naranja): antes no existía y eso obligaba a meter aquí
 * una clase suelta de Tailwind, y en la tarjeta de entreno hacía que «off»
 * cayera sobre `--color-warning`, el MISMO que «parcial» — el atleta no podía
 * distinguir «lo hice a medias» de «lo hice, pero fuera de lo prescrito». El
 * naranja es justo lo que pide la distinción de 6 estados: cae entre el ámbar
 * de «parcial» y el rojo de «no realizado», sin confundirse con ninguno.
 * Nunca `--color-brand`, que significa «acción propia», no un estado.
 *
 * ── LAS CLASES VAN LITERALES, NUNCA COMPUESTAS ─────────────────────────────
 * Aquí había un helper `tokenSwatch(cssVar, opacidad)` que construía las
 * clases interpolando (`text-[color:${ref}]`). Se veía más limpio y estaba
 * ROTO: Tailwind v4 escanea el código FUENTE en busca de nombres de clase, y
 * una clase que solo existe tras evaluar una plantilla en tiempo de ejecución
 * es invisible para ese escaneo — nunca llega a generarse en el CSS.
 *
 * El fallo no saltaba a la vista porque tres de los cuatro tokens colaban de
 * rebote: `text-[color:var(--color-success)]` y sus hermanos SÍ aparecen
 * literales en otros ficheros del repo, así que Tailwind ya los había
 * generado. `--color-info` no aparecía en ninguno, así que su clase no
 * existía y el icono de "Solo Strava" caía al color heredado: se pintaba
 * BLANCO en vez de azul, sin error, sin aviso y sin fallar ningún test.
 *
 * Misma familia que componer nombres de variable CSS (`var(--zone-${n})`):
 * fabricar identificadores en ejecución rompe cualquier análisis estático y
 * el fallo es siempre silencioso. La fuente única se conserva —de este mapa
 * salen el calendario y la leyenda— pero cada clase se escribe entera.
 */
const COMPLIANCE_SWATCH: Record<CalendarComplianceKind, ComplianceSwatch> = {
  ok: {
    label: "Cumplido",
    icon: CheckCircle2,
    border: "border-[color:var(--color-success)]/70",
    text: "text-[color:var(--color-success)]",
    badgeTint:
      "bg-[color:var(--color-success)]/10 ring-[color:var(--color-success)]/30",
  },
  partial: {
    label: "Parcial",
    icon: CircleDot,
    border: "border-[color:var(--color-warning)]/70",
    text: "text-[color:var(--color-warning)]",
    badgeTint:
      "bg-[color:var(--color-warning)]/10 ring-[color:var(--color-warning)]/30",
  },
  off: {
    label: "Fuera de rango",
    icon: CircleSlash,
    border: "border-[color:var(--color-offrange)]/70",
    text: "text-[color:var(--color-offrange)]",
    badgeTint:
      "bg-[color:var(--color-offrange)]/10 ring-[color:var(--color-offrange)]/30",
  },
  missed: {
    label: "No realizado",
    icon: XCircle,
    border: "border-[color:var(--color-danger)]/60",
    text: "text-[color:var(--color-danger)]",
    badgeTint:
      "bg-[color:var(--color-danger)]/10 ring-[color:var(--color-danger)]/30",
  },
  pending: {
    label: "Pendiente",
    icon: CircleDashed,
    border: "border-[color:var(--color-border)]",
    text: "text-[color:var(--color-fg-subtle)]",
    badgeTint: "bg-[color:var(--color-surface-2)] ring-[color:var(--color-border)]",
  },
  unplanned: {
    label: "Solo Strava",
    icon: CircleDot,
    border: "border-[color:var(--color-info)]/60",
    text: "text-[color:var(--color-info)]",
    badgeTint:
      "bg-[color:var(--color-info)]/10 ring-[color:var(--color-info)]/30",
  },
};

/** Orden de la leyenda (de "mejor" a "peor", con Pendiente al final). */
const COMPLIANCE_LEGEND_ORDER: CalendarComplianceKind[] = [
  "ok",
  "partial",
  "off",
  "missed",
  "unplanned",
  "pending",
];

/** Rango de prioridad para "estado dominante" de una celda. */
const COMPLIANCE_PRIORITY: Record<CalendarComplianceKind, number> = {
  off: 5,
  missed: 4,
  partial: 3,
  unplanned: 2,
  ok: 1,
  pending: 0,
};

/**
 * Mes sin nada que enseñar. Igual que en la pantalla de inicio, son DOS
 * situaciones distintas que se contaban como una: a un atleta con el plan
 * entero montado —pero que arranca en septiembre— se le decía en agosto que
 * su entrenador no había programado nada. Ahora, si hay entrenos por delante,
 * se dice CUÁNDO y se ofrece el salto a ese mes, que además le ahorra ir
 * pinchando la flecha a ciegas.
 */
async function EmptyMonth({ year, month }: { year: number; month: number }) {
  // Último día del mes visible: buscamos el primer entreno POSTERIOR a él.
  const lastOfMonth = `${year}-${pad2(month)}-31`;
  const nextIso = await fetchNextScheduledDate(lastOfMonth);

  if (!nextIso) {
    return (
      <EmptyState
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title={`Sin entrenos en ${MONTH_NAMES[month - 1]}`}
        description="Tu coach aún no ha programado entrenos para este mes y no hay actividades sincronizadas."
      />
    );
  }

  const [ny, nm, nd] = nextIso.split("-").map(Number);
  return (
    <EmptyState
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title={`Sin entrenos en ${MONTH_NAMES[month - 1]}`}
      description={`Tu plan continúa el ${nd} de ${MONTH_NAMES[nm - 1]}${ny !== year ? ` de ${ny}` : ""}. Este mes no tienes nada programado.`}
      action={
        <Link
          href={`/calendario?ym=${nextIso.slice(0, 7)}`}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
        >
          Ir a {MONTH_NAMES[nm - 1]}
        </Link>
      }
    />
  );
}

function parseYm(input: string | undefined): { year: number; month: number } {
  const now = new Date();
  if (!input) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const m = /^(\d{4})-(\d{2})$/.exec(input);
  if (!m) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || mo < 1 || mo > 12) {
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  return { year: y, month: mo };
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

function nextYm(year: number, month: number) {
  return month === 12 ? `${year + 1}-01` : `${year}-${pad2(month + 1)}`;
}
function prevYm(year: number, month: number) {
  return month === 1 ? `${year - 1}-12` : `${year}-${pad2(month - 1)}`;
}

function dayInMonth(date: string, monthFirst: string): boolean {
  return date.startsWith(monthFirst.slice(0, 7));
}

function isToday(date: string): boolean {
  const now = new Date();
  return (
    date ===
    `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
  );
}

/** Estado "dominante" de la celda para colorear el borde lateral. */
function dominantCompliance(
  assignments: CalendarAssignment[],
  hasLoose: boolean,
): CalendarComplianceKind | null {
  if (assignments.length === 0) {
    return hasLoose ? "unplanned" : null;
  }
  let best: CalendarComplianceKind = assignments[0].compliance;
  for (const a of assignments) {
    if (COMPLIANCE_PRIORITY[a.compliance] > COMPLIANCE_PRIORITY[best]) {
      best = a.compliance;
    }
  }
  return best;
}

function AssignmentMini({ a }: { a: CalendarAssignment }) {
  const swatch = COMPLIANCE_SWATCH[a.compliance];
  const border = swatch.border;
  const dotColor = swatch.text;
  const sportColor = a.discipline_code ? SPORT_COLOR[a.discipline_code] : "text-[color:var(--color-fg-muted)]";
  const done = a.primary_match;
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-md border-l-2 bg-[color:var(--color-surface)] px-1.5 py-1 text-[10px] leading-tight shadow-sm",
        border,
      )}
      title={a.title}
    >
      <div className="flex items-center gap-1">
        <SportIcon
          discipline={a.discipline_code}
          className={cn("size-3 shrink-0", sportColor)}
          aria-hidden
        />
        <span className="truncate font-medium text-[color:var(--color-fg)]">
          {a.title}
        </span>
        <CircleDot
          className={cn("ml-auto size-2 shrink-0 fill-current", dotColor)}
          aria-hidden
        />
      </div>
      {a.structure && <WorkoutProfile structure={a.structure} height={24} />}
      {(a.planned || done) && (
        <div className="flex items-center gap-1.5 text-[9px] tabular-nums text-[color:var(--color-fg-muted)]">
          {done?.moving_time_s != null || a.planned?.duration_s != null ? (
            <span>
              {done?.moving_time_s != null && (
                <strong className="text-[color:var(--color-fg)]">
                  {formatDuration(done.moving_time_s)}
                </strong>
              )}
              {a.planned?.duration_s != null && (
                <>
                  {done?.moving_time_s != null && (
                    <span className="text-[color:var(--color-fg-subtle)]"> / </span>
                  )}
                  <span className="text-[color:var(--color-fg-subtle)]">
                    {formatDuration(a.planned.duration_s)}
                  </span>
                </>
              )}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

function LooseActivityMini({
  act,
}: {
  act: CalendarDay["loose_activities"][number];
}) {
  const sportColor = act.discipline_code
    ? SPORT_COLOR[act.discipline_code]
    : "text-[color:var(--color-brand)]";
  return (
    <div
      className="flex items-center gap-1 truncate rounded-md border-l-2 border-sky-500/50 bg-sky-500/5 px-1.5 py-1 text-[10px] leading-tight"
      title={act.name ?? "Actividad"}
    >
      <SportIcon
        discipline={act.discipline_code}
        className={cn("size-3 shrink-0", sportColor)}
        aria-hidden
      />
      <span className="truncate text-[color:var(--color-fg)]">
        {act.name ?? "Actividad"}
      </span>
    </div>
  );
}

function DayCell({
  date,
  data,
  inMonth,
}: {
  date: string;
  data: CalendarDay | undefined;
  inMonth: boolean;
}) {
  const today = isToday(date);
  const assignments = data?.assignments ?? [];
  const loose = data?.loose_activities ?? [];
  const dayNum = Number(date.slice(8, 10));
  const hasAny = assignments.length > 0 || loose.length > 0;
  const dom = dominantCompliance(assignments, loose.length > 0);
  const sideBorder = dom
    ? COMPLIANCE_SWATCH[dom].border
    : "border-[color:var(--color-border-subtle)]";

  return (
    <Link
      href={`/calendario/dia/${date}`}
      className={cn(
        "group flex min-h-[120px] flex-col gap-1 rounded-lg border border-[color:var(--color-border-subtle)] border-l-2 bg-[color:var(--color-surface)] p-1.5 transition-colors duration-150",
        "hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-2)]",
        sideBorder,
        !inMonth && "opacity-40",
        today && "ring-1 ring-[color:var(--color-brand)]",
      )}
      aria-label={`Ver detalle del día ${dayNum}`}
    >
      <div className="mb-0.5 flex items-center justify-between">
        <span
          className={cn(
            "text-[11px] font-semibold tabular-nums",
            today
              ? "text-[color:var(--color-brand)]"
              : "text-[color:var(--color-fg)]",
          )}
        >
          {dayNum}
        </span>
        {hasAny && (
          <ChevronRight
            className="size-3 text-[color:var(--color-fg-subtle)] opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden
          />
        )}
      </div>

      <div className="flex flex-col gap-1">
        {assignments.slice(0, 3).map((a) => (
          <AssignmentMini key={a.id} a={a} />
        ))}
        {assignments.length > 3 && (
          <span className="text-[9px] text-[color:var(--color-fg-muted)]">
            +{assignments.length - 3} más
          </span>
        )}
        {loose.slice(0, 2).map((act) => (
          <LooseActivityMini key={act.id} act={act} />
        ))}
      </div>
    </Link>
  );
}

/** Sparkline SVG inline — tiempo total (s) por día (7 puntos). */
function Sparkline({ values }: { values: number[] }) {
  const W = 64;
  const H = 24;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? W / (values.length - 1) : W;
  const pts = values.map((v, i) => {
    const x = i * step;
    const y = H - (v / max) * (H - 2) - 1;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const hasAny = values.some((v) => v > 0);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      className="text-[color:var(--color-brand)]"
      aria-hidden
    >
      {hasAny ? (
        <>
          <polyline
            points={pts.join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {values.map((v, i) => {
            if (v === 0) return null;
            const x = i * step;
            const y = H - (v / max) * (H - 2) - 1;
            return (
              <circle key={i} cx={x} cy={y} r={1.2} fill="currentColor" />
            );
          })}
        </>
      ) : (
        <line
          x1={0}
          y1={H / 2}
          x2={W}
          y2={H / 2}
          stroke="currentColor"
          strokeWidth={1}
          strokeDasharray="2 2"
          opacity={0.3}
        />
      )}
    </svg>
  );
}

function WeekTotalsCell({
  totals,
  daySeconds,
}: {
  totals: ReturnType<typeof weekTotals>;
  daySeconds: number[];
}) {
  const empty =
    totals.planned_count === 0 &&
    totals.done_distance_m === 0 &&
    totals.done_duration_s === 0;
  const pct =
    totals.planned_count > 0
      ? (totals.completed_count / totals.planned_count) * 100
      : 0;
  const accent =
    totals.planned_count === 0
      ? "border-[color:var(--color-border-subtle)]"
      : pct >= 80
        ? "border-emerald-500/60"
        : pct >= 50
          ? "border-amber-500/60"
          : "border-orange-500/60";

  return (
    <div
      className={cn(
        "flex min-h-[120px] flex-col gap-1 rounded-lg border border-[color:var(--color-border-subtle)] border-l-2 bg-[color:var(--color-surface)] p-1.5 text-[10px]",
        accent,
      )}
    >
      <span className="text-[9px] font-medium uppercase tracking-wider text-[color:var(--color-fg-subtle)]">
        Semana
      </span>
      {empty ? (
        <span className="text-[color:var(--color-fg-subtle)]">—</span>
      ) : (
        <>
          {totals.planned_count > 0 && (
            <span className="text-[color:var(--color-fg-muted)]">
              <strong className="tabular-nums text-[color:var(--color-fg)]">
                {totals.completed_count}/{totals.planned_count}
              </strong>{" "}
              entrenos
            </span>
          )}
          {(totals.done_duration_s > 0 || totals.planned_duration_s > 0) && (
            <span className="tabular-nums text-[color:var(--color-fg-muted)]">
              <strong className="text-[color:var(--color-fg)]">
                {formatDuration(totals.done_duration_s)}
              </strong>
              {totals.planned_duration_s > 0 && (
                <span className="text-[color:var(--color-fg-subtle)]">
                  {" / "}
                  {formatDuration(totals.planned_duration_s)}
                </span>
              )}
            </span>
          )}
          {(totals.done_distance_m > 0 || totals.planned_distance_m > 0) && (
            <span className="tabular-nums text-[color:var(--color-fg-muted)]">
              <strong className="text-[color:var(--color-fg)]">
                {formatDistance(totals.done_distance_m)}
              </strong>
              {totals.planned_distance_m > 0 && (
                <span className="text-[color:var(--color-fg-subtle)]">
                  {" / "}
                  {formatDistance(totals.planned_distance_m)}
                </span>
              )}
            </span>
          )}
          <div className="mt-auto pt-1">
            <Sparkline values={daySeconds} />
          </div>
        </>
      )}
    </div>
  );
}

/** Devuelve los segundos totales del día (assignments + loose). */
function daySeconds(date: string, data: CalendarMonth): number {
  const cell = data.days.get(date);
  if (!cell) return 0;
  let s = 0;
  for (const a of cell.assignments) {
    if (a.primary_match?.moving_time_s) s += a.primary_match.moving_time_s;
    else if (a.planned?.duration_s) s += a.planned.duration_s;
  }
  for (const act of cell.loose_activities) {
    if (act.moving_time_s) s += act.moving_time_s;
  }
  return s;
}

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const GRID = "grid grid-cols-[repeat(7,minmax(0,1fr))_minmax(72px,96px)] gap-1";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string }>;
}) {
  const params = await searchParams;
  const { year, month } = parseYm(params.ym);
  const { rows, monthFirst } = buildMonthGrid(year, month);
  const data = await fetchCalendarMonth(year, month);

  const monthHasAny = Array.from(data.days.values()).some(
    (d) => d.assignments.length > 0 || d.loose_activities.length > 0,
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[color:var(--color-fg-subtle)]">
            Calendario
          </span>
          <h1 className="text-2xl font-semibold capitalize text-[color:var(--color-fg)] sm:text-3xl">
            {MONTH_NAMES[month - 1]}{" "}
            <span className="tabular-nums text-[color:var(--color-fg-muted)]">
              {year}
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href={`/calendario?ym=${prevYm(year, month)}`} aria-label="Mes anterior">
            <Button variant="outline" size="sm" className="min-h-9 px-2">
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
          </Link>
          <Link href="/calendario">
            <Button variant="outline" size="sm" className="min-h-9 gap-1.5">
              <Calendar className="size-4" aria-hidden />
              Hoy
            </Button>
          </Link>
          <Link href={`/calendario?ym=${nextYm(year, month)}`} aria-label="Mes siguiente">
            <Button variant="outline" size="sm" className="min-h-9 px-2">
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </Link>
        </div>
      </header>

      {!monthHasAny && (
        <div className="mb-4">
          <EmptyMonth year={year} month={month} />
        </div>
      )}

      {/* Cabecera de columnas (7 días + columna semana) */}
      <div
        className={cn(
          "mb-1.5",
          GRID,
          "text-center font-mono text-[10px] font-medium uppercase tracking-wider text-[color:var(--color-fg-subtle)]",
        )}
      >
        {WEEKDAYS.map((d) => (
          <div key={d}>{d}</div>
        ))}
        <div className="pr-1 text-right">Semana</div>
      </div>

      <div className="flex flex-col gap-1">
        {rows.map((row, ri) => {
          const tot = weekTotals(row, data);
          const series = row.map((date) => daySeconds(date, data));
          return (
            <div key={ri} className={GRID}>
              {row.map((date) => (
                <DayCell
                  key={date}
                  date={date}
                  data={data.days.get(date)}
                  inMonth={dayInMonth(date, monthFirst)}
                />
              ))}
              <WeekTotalsCell totals={tot} daySeconds={series} />
            </div>
          );
        })}
      </div>

      {/* Leyenda — generada desde COMPLIANCE_SWATCH, la MISMA fuente que
          colorea las celdas de arriba. No hay una segunda lista que
          mantener sincronizada a mano. */}
      <footer className="mt-5 flex flex-wrap items-center gap-2 text-[11px]">
        {COMPLIANCE_LEGEND_ORDER.map((kind) => {
          const s = COMPLIANCE_SWATCH[kind];
          const Icon = s.icon;
          return (
            <Badge
              key={kind}
              tone="neutral"
              className={cn(s.badgeTint, "gap-1.5")}
            >
              <Icon className={cn("size-3", s.text)} aria-hidden />
              {s.label}
            </Badge>
          );
        })}
        <span className="ml-auto flex items-center gap-1 text-[color:var(--color-fg-subtle)]">
          <Clock className="size-3" aria-hidden />
          <span>Tiempo por día en la columna Semana</span>
        </span>
      </footer>
    </div>
  );
}

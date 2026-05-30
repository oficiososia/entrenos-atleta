import Link from "next/link";

import {
  buildMonthGrid,
  fetchCalendarMonth,
  weekTotals,
  type CalendarAssignment,
  type CalendarComplianceKind,
  type CalendarDay,
} from "@/lib/athlete/calendar";
import { DISCIPLINE_META } from "@/lib/strava/discipline";
import { formatDistance, formatDuration } from "@/lib/strava/format";
import { WorkoutProfile } from "@/components/workout-profile";

export const dynamic = "force-dynamic";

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

const COMPLIANCE_BORDER: Record<CalendarComplianceKind, string> = {
  ok: "border-emerald-300",
  partial: "border-amber-300",
  off: "border-orange-300",
  missed: "border-red-200",
  pending: "border-neutral-200",
  unplanned: "border-sky-200",
};

const COMPLIANCE_DOT: Record<CalendarComplianceKind, string> = {
  ok: "bg-emerald-400",
  partial: "bg-amber-400",
  off: "bg-orange-400",
  missed: "bg-red-300",
  pending: "bg-neutral-300",
  unplanned: "bg-sky-400",
};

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

function AssignmentMini({ a }: { a: CalendarAssignment }) {
  const meta = a.discipline_code ? DISCIPLINE_META[a.discipline_code] : null;
  const border = COMPLIANCE_BORDER[a.compliance];
  const done = a.primary_match;
  return (
    <div
      className={`flex flex-col gap-1 rounded border-l-2 ${border} bg-white px-1.5 py-1 text-[10px] leading-tight shadow-sm`}
      title={a.title}
    >
      <div className="flex items-center gap-1">
        <span aria-hidden>{meta?.emoji ?? "•"}</span>
        <span className="truncate font-medium text-neutral-900">{a.title}</span>
        <span
          className={`ml-auto inline-block size-1.5 rounded-full ${COMPLIANCE_DOT[a.compliance]}`}
          aria-hidden
        />
      </div>
      {a.structure && <WorkoutProfile structure={a.structure} height={24} />}
      {(a.planned || done) && (
        <div className="flex items-center gap-1.5 text-[9px] tabular-nums text-neutral-600">
          {done?.moving_time_s != null || a.planned?.duration_s != null ? (
            <span>
              {done?.moving_time_s != null && (
                <strong className="text-neutral-900">
                  {formatDuration(done.moving_time_s)}
                </strong>
              )}
              {a.planned?.duration_s != null && (
                <>
                  {done?.moving_time_s != null && (
                    <span className="text-neutral-400"> / </span>
                  )}
                  <span className="text-neutral-500">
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
  const meta = act.discipline_code ? DISCIPLINE_META[act.discipline_code] : null;
  return (
    <div
      className="flex items-center gap-1 truncate rounded border-l-2 border-[#FC4C02]/40 bg-orange-50/60 px-1.5 py-1 text-[10px] leading-tight"
      title={act.name ?? "Actividad"}
    >
      <span aria-hidden>{meta?.emoji ?? "🟠"}</span>
      <span className="truncate text-neutral-800">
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

  return (
    <Link
      href={`/calendario/dia/${date}`}
      className={`flex min-h-[120px] flex-col gap-1 rounded-lg border bg-neutral-50/40 p-1.5 transition hover:border-neutral-400 hover:bg-white ${
        !inMonth ? "opacity-40" : ""
      } ${today ? "border-neutral-900" : "border-neutral-100"}`}
      aria-label={`Ver detalle del día ${dayNum}`}
    >
      <div className="mb-0.5 flex items-center justify-between">
        <span
          className={`text-[11px] font-semibold tabular-nums ${
            today
              ? "rounded-full bg-neutral-900 px-1.5 text-white"
              : "text-neutral-700"
          }`}
        >
          {dayNum}
        </span>
        {hasAny && (
          <span className="text-[9px] text-neutral-400" aria-hidden>
            →
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        {assignments.slice(0, 3).map((a) => (
          <AssignmentMini key={a.id} a={a} />
        ))}
        {assignments.length > 3 && (
          <span className="text-[9px] text-neutral-500">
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

function WeekTotalsCell({
  totals,
}: {
  totals: ReturnType<typeof weekTotals>;
}) {
  const empty =
    totals.planned_count === 0 &&
    totals.done_distance_m === 0 &&
    totals.done_duration_s === 0;
  return (
    <div className="flex min-h-[120px] flex-col gap-1 rounded-lg border border-neutral-100 bg-white/60 p-1.5 text-[10px]">
      <span className="text-[9px] font-medium uppercase tracking-wide text-neutral-500">
        Semana
      </span>
      {empty ? (
        <span className="text-neutral-400">—</span>
      ) : (
        <>
          {totals.planned_count > 0 && (
            <span className="text-neutral-700">
              <strong className="text-neutral-900 tabular-nums">
                {totals.completed_count}/{totals.planned_count}
              </strong>{" "}
              entrenos
            </span>
          )}
          {(totals.done_duration_s > 0 || totals.planned_duration_s > 0) && (
            <span className="tabular-nums text-neutral-700">
              <strong className="text-neutral-900">
                {formatDuration(totals.done_duration_s)}
              </strong>
              {totals.planned_duration_s > 0 && (
                <span className="text-neutral-400">
                  {" / "}
                  <span className="text-neutral-500">
                    {formatDuration(totals.planned_duration_s)}
                  </span>
                </span>
              )}
            </span>
          )}
          {(totals.done_distance_m > 0 || totals.planned_distance_m > 0) && (
            <span className="tabular-nums text-neutral-700">
              <strong className="text-neutral-900">
                {formatDistance(totals.done_distance_m)}
              </strong>
              {totals.planned_distance_m > 0 && (
                <span className="text-neutral-400">
                  {" / "}
                  <span className="text-neutral-500">
                    {formatDistance(totals.planned_distance_m)}
                  </span>
                </span>
              )}
            </span>
          )}
        </>
      )}
    </div>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string }>;
}) {
  const params = await searchParams;
  const { year, month } = parseYm(params.ym);
  const { rows, monthFirst } = buildMonthGrid(year, month);
  const data = await fetchCalendarMonth(year, month);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold capitalize">
          {MONTH_NAMES[month - 1]} {year}
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/calendario?ym=${prevYm(year, month)}`}
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
          >
            ← Anterior
          </Link>
          <Link
            href="/calendario"
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
          >
            Hoy
          </Link>
          <Link
            href={`/calendario?ym=${nextYm(year, month)}`}
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100"
          >
            Siguiente →
          </Link>
        </div>
      </header>

      {/* Cabecera de columnas (7 días + columna semana) */}
      <div className="mb-1 grid grid-cols-[repeat(7,minmax(0,1fr))_140px] gap-1 text-center text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        <div>Lun</div>
        <div>Mar</div>
        <div>Mié</div>
        <div>Jue</div>
        <div>Vie</div>
        <div>Sáb</div>
        <div>Dom</div>
        <div className="text-right pr-2">Semana</div>
      </div>

      <div className="flex flex-col gap-1">
        {rows.map((row, ri) => {
          const tot = weekTotals(row, data);
          return (
            <div
              key={ri}
              className="grid grid-cols-[repeat(7,minmax(0,1fr))_140px] gap-1"
            >
              {row.map((date) => (
                <DayCell
                  key={date}
                  date={date}
                  data={data.days.get(date)}
                  inMonth={dayInMonth(date, monthFirst)}
                />
              ))}
              <WeekTotalsCell totals={tot} />
            </div>
          );
        })}
      </div>

      {/* Leyenda */}
      <footer className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-neutral-600">
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-emerald-400" /> Cumplido
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-amber-400" /> Parcial
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-orange-400" /> Fuera de rango
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-red-300" /> No realizado
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-sky-400" /> Solo Strava
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-neutral-300" /> Pendiente
        </span>
      </footer>
    </div>
  );
}

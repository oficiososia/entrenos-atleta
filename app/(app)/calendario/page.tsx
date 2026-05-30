import Link from "next/link";

import {
  buildMonthGrid,
  fetchCalendarMonth,
  type CalendarDay,
} from "@/lib/athlete/calendar";
import { DISCIPLINE_META } from "@/lib/strava/discipline";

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
  return month === 12
    ? `${year + 1}-01`
    : `${year}-${pad2(month + 1)}`;
}
function prevYm(year: number, month: number) {
  return month === 1
    ? `${year - 1}-12`
    : `${year}-${pad2(month - 1)}`;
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
  const activities = data?.activities ?? [];
  const dayNum = Number(date.slice(8, 10));

  const completedCount = assignments.filter((a) => a.status === "completed").length;
  const hasActivities = activities.length > 0;
  const hasAny = assignments.length > 0 || activities.length > 0;

  // Estado dominante para el color del borde
  let borderClass = "border-neutral-100";
  if (assignments.length > 0 && completedCount === assignments.length) {
    borderClass = "border-emerald-300";
  } else if (assignments.length > 0 && hasActivities) {
    borderClass = "border-amber-300";
  } else if (assignments.length > 0) {
    borderClass = "border-neutral-200";
  } else if (hasActivities) {
    borderClass = "border-orange-200";
  }

  return (
    <div
      className={`relative flex min-h-[88px] flex-col gap-1 rounded-lg border bg-white p-1.5 text-xs ${borderClass} ${!inMonth ? "opacity-40" : ""}`}
    >
      <div className="flex items-center justify-between">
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
          <span className="text-[9px] tabular-nums text-neutral-400">
            {activities.length > 0 && (
              <span className="text-[#FC4C02]">●</span>
            )}{" "}
            {assignments.length > 0 && (
              <span>
                {completedCount}/{assignments.length}
              </span>
            )}
          </span>
        )}
      </div>

      {/* Planeado */}
      {assignments.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {assignments.slice(0, 3).map((a) => {
            const meta = a.discipline_code
              ? DISCIPLINE_META[a.discipline_code]
              : null;
            const done = a.status === "completed";
            const skipped = a.status === "skipped";
            return (
              <li
                key={a.id}
                className={`flex items-center gap-1 truncate rounded px-1 py-0.5 text-[10px] leading-tight ${
                  done
                    ? "bg-emerald-50 text-emerald-800"
                    : skipped
                      ? "bg-amber-50 text-amber-800"
                      : meta
                        ? `${meta.bg} ${meta.fg}`
                        : "bg-neutral-100 text-neutral-700"
                }`}
                title={`${a.title} · ${a.status}`}
              >
                <span aria-hidden>{meta?.emoji ?? "•"}</span>
                <span className="truncate">{a.title}</span>
              </li>
            );
          })}
          {assignments.length > 3 && (
            <li className="text-[9px] text-neutral-500">
              +{assignments.length - 3} más
            </li>
          )}
        </ul>
      )}

      {/* Actividades (si hay y NO hay assignments visibles ya) */}
      {activities.length > 0 && assignments.length === 0 && (
        <ul className="flex flex-col gap-0.5">
          {activities.slice(0, 2).map((act) => {
            const meta = act.discipline_code
              ? DISCIPLINE_META[act.discipline_code]
              : null;
            return (
              <li
                key={act.id}
                className="flex items-center gap-1 truncate rounded bg-orange-50 px-1 py-0.5 text-[10px] leading-tight text-orange-900"
                title={act.name ?? "Actividad"}
              >
                <span aria-hidden>{meta?.emoji ?? "🟠"}</span>
                <span className="truncate">{act.name ?? "Actividad"}</span>
              </li>
            );
          })}
        </ul>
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
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <header className="mb-4 flex items-center justify-between">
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

      {/* Cabecera de días */}
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase tracking-wide text-neutral-500">
        <div>Lun</div>
        <div>Mar</div>
        <div>Mié</div>
        <div>Jue</div>
        <div>Vie</div>
        <div>Sáb</div>
        <div>Dom</div>
      </div>

      {/* Grid del mes */}
      <div className="flex flex-col gap-1">
        {rows.map((row, ri) => (
          <div key={ri} className="grid grid-cols-7 gap-1">
            {row.map((date) => (
              <DayCell
                key={date}
                date={date}
                data={data.days.get(date)}
                inMonth={dayInMonth(date, monthFirst)}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Leyenda */}
      <footer className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-neutral-600">
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-[#FC4C02]" /> Actividad de
          Strava
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded border border-emerald-400 bg-emerald-50" />{" "}
          Todo cumplido
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded border border-amber-400 bg-amber-50" />{" "}
          Parcial
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded border border-neutral-300 bg-white" />{" "}
          Planeado sin hacer
        </span>
      </footer>
    </div>
  );
}

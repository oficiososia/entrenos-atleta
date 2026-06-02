import Link from "next/link";
import { Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { weeksUntil, type GoalEvent } from "@/lib/athlete/goal-events";

const MONTHS_SHORT = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const SPORT_LABEL: Record<NonNullable<GoalEvent["sport"]>, string> = {
  triathlon: "Triatlón",
  run: "Carrera",
  bike: "Ciclismo",
  swim: "Natación",
  duathlon: "Duatlón",
  other: "Otro",
};

function formatShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

function weekLabel(weeks: number): string {
  if (weeks === 0) return "esta semana";
  if (weeks === 1) return "en 1 semana";
  return `en ${weeks} semanas`;
}

interface GoalCardProps {
  nextA: GoalEvent | null;
  todayIso: string;
}

/**
 * Hero card que muestra el próximo evento de prioridad A (carrera objetivo)
 * con "cuenta atrás" en semanas. Si no hay → no renderiza nada.
 *
 * Render server-only (sin estado), accesible al teclado vía link a /objetivos.
 */
export function GoalCard({ nextA, todayIso }: GoalCardProps) {
  if (!nextA) return null;

  const weeks = weeksUntil(nextA.event_date, todayIso);
  const dateLabel = formatShort(nextA.event_date);

  return (
    <Link
      href="/objetivos"
      className="group block rounded-xl border border-[color:var(--color-brand)]/30 bg-[color:var(--color-brand-soft)] p-4 shadow-sm transition-colors hover:border-[color:var(--color-brand)]/50 sm:p-5"
      aria-label={`Próxima carrera A: ${nextA.name}, ${weekLabel(weeks)}`}
    >
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand)] text-white shadow-sm">
          <Trophy className="size-5" aria-hidden />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="danger">A</Badge>
            <span className="text-[11px] font-medium uppercase tracking-wide text-[color:var(--color-brand)]">
              Carrera objetivo
            </span>
          </div>
          <h2 className="truncate text-lg font-semibold text-[color:var(--color-fg)] sm:text-xl">
            {nextA.name}
          </h2>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            <span className="font-semibold text-[color:var(--color-fg)]">
              {weekLabel(weeks)}
            </span>{" "}
            · {dateLabel}
            {nextA.sport && ` · ${SPORT_LABEL[nextA.sport]}`}
          </p>
        </div>
        <span
          className="self-center text-sm text-[color:var(--color-brand)] opacity-60 transition-opacity group-hover:opacity-100"
          aria-hidden
        >
          →
        </span>
      </div>
    </Link>
  );
}

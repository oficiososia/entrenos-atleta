import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { eventCountdownLabel } from "@/lib/athlete/agenda";
import type { GoalEvent } from "@/lib/athlete/goal-events";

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

interface GoalCardProps {
  nextA: GoalEvent | null;
  todayIso: string;
}

/**
 * Hero card que muestra el próximo evento de prioridad A (carrera objetivo)
 * con "cuenta atrás". Si no hay → no renderiza nada.
 *
 * Render server-only (sin estado), accesible al teclado vía link a /objetivos.
 */
export function GoalCard({ nextA, todayIso }: GoalCardProps) {
  if (!nextA) return null;

  const countdown = eventCountdownLabel(nextA.event_date, todayIso);
  const dateLabel = formatShort(nextA.event_date);

  return (
    <Link
      href="/objetivos"
      className="group flex items-center gap-4 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 transition-colors hover:border-[color:var(--color-fg-subtle)] sm:p-5"
      aria-label={`Próxima carrera A: ${nextA.name}, ${countdown}`}
    >
      {/* Rediseño premium (25-oct): fuera el fondo violeta, la sombra y el
          trofeo blanco sobre cuadrado violeta. La jerarquía la hace la letra:
          rótulo pequeño, nombre grande, cuenta atrás en tinta plena. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="danger">A</Badge>
          <span className="text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.08em] text-[color:var(--color-fg-subtle)]">
            Carrera objetivo
          </span>
        </div>
        <h2 className="truncate text-[length:var(--fs-6)] font-semibold text-[color:var(--color-fg)]">
          {nextA.name}
        </h2>
        <p className="text-[length:var(--fs-3)] tabular-nums text-[color:var(--color-fg-muted)]">
          <span className="font-semibold text-[color:var(--color-fg)]">
            {countdown}
          </span>{" "}
          · {dateLabel}
          {nextA.sport && ` · ${SPORT_LABEL[nextA.sport]}`}
        </p>
      </div>
      <ChevronRight
        className="size-4 shrink-0 text-[color:var(--color-fg-subtle)] transition-colors group-hover:text-[color:var(--color-fg)]"
        aria-hidden
      />
    </Link>
  );
}

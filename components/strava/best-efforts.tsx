import { Trophy } from "lucide-react";

import { formatDuration } from "@/lib/strava/format";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface BestEffort {
  name: string;
  distance: number;
  elapsed_time: number;
  moving_time: number;
  pr_rank: number | null;
  achievements?: unknown[];
}

export function BestEfforts({ efforts }: { efforts: BestEffort[] }) {
  if (!efforts || efforts.length === 0) return null;
  return (
    <Card className="p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[color:var(--color-fg)]">
        <Trophy className="size-4 text-[color:var(--color-warning)]" aria-hidden />
        Mejores tiempos
      </h3>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {efforts.map((e, i) => (
          <li
            key={`${e.name}-${i}`}
            className="flex flex-col rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2"
          >
            <span className="flex items-center justify-between gap-1 text-[10px] font-medium uppercase tracking-wide text-[color:var(--color-fg-muted)]">
              <span className="truncate">{e.name}</span>
              {e.pr_rank === 1 && (
                <Badge tone="warning" className="px-1.5 text-[9px]">
                  <Trophy className="size-3" aria-hidden />
                  PR
                </Badge>
              )}
            </span>
            <span className="text-base font-semibold tabular-nums text-[color:var(--color-fg)]">
              {formatDuration(e.moving_time)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

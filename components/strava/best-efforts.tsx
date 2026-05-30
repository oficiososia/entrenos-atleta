import { formatDuration } from "@/lib/strava/format";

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
    <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-neutral-900">
        Mejores tiempos
      </h3>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {efforts.map((e, i) => (
          <li
            key={`${e.name}-${i}`}
            className="flex flex-col rounded-lg border border-neutral-200 px-3 py-2"
          >
            <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-neutral-500">
              {e.name}
              {e.pr_rank === 1 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-[9px] font-semibold text-amber-800">
                  PR
                </span>
              )}
            </span>
            <span className="text-base font-semibold tabular-nums text-neutral-900">
              {formatDuration(e.moving_time)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { CalendarX2, Footprints } from "lucide-react";

import {
  fetchMyAssignments,
  fetchMyActivitiesForSummary,
  type AthleteAssignment,
} from "@/lib/athlete/queries";
import { WeeklySummary } from "@/components/strava/weekly-summary";
import { AssignmentCard } from "@/components/assignment-card";
import { EmptyState } from "@/components/ui/empty-state";

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function groupByDate(items: AthleteAssignment[]) {
  const map = new Map<string, AthleteAssignment[]>();
  for (const item of items) {
    const list = map.get(item.scheduled_date) ?? [];
    list.push(item);
    map.set(item.scheduled_date, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export default async function MyTrainingsPage() {
  const [assignments, summaryActivities] = await Promise.all([
    fetchMyAssignments(),
    fetchMyActivitiesForSummary(),
  ]);
  const groups = groupByDate(assignments);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <div className="mb-5 flex items-center gap-2">
        <Footprints
          className="size-6 text-[color:var(--color-brand)]"
          aria-hidden
        />
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Mis entrenos
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* En mobile/tablet WeeklySummary va arriba; en desktop a la derecha sticky */}
        <div className="order-1 lg:hidden">
          <WeeklySummary activities={summaryActivities} />
        </div>

        <div className="order-2 lg:order-1 lg:col-span-2">
          {groups.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title="Aún no tienes entrenos asignados"
              description="Cuando tu coach te asigne entrenos aparecerán aquí."
            />
          ) : (
            <ul className="flex flex-col gap-6">
              {groups.map(([date, items]) => (
                <li key={date} className="flex flex-col gap-2">
                  <h2 className="text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
                    {formatDate(date)}
                  </h2>
                  <ul className="flex flex-col gap-3">
                    {items.map((a) => (
                      <li key={a.id}>
                        <AssignmentCard a={a} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="order-3 hidden lg:order-2 lg:col-span-1 lg:block">
          <div className="sticky top-6">
            <WeeklySummary activities={summaryActivities} />
          </div>
        </aside>
      </div>
    </div>
  );
}

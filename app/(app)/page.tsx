import {
  fetchMyAssignments,
  fetchMyActivitiesForSummary,
  type AthleteAssignment,
} from "@/lib/athlete/queries";
import { WeeklySummary } from "@/components/strava/weekly-summary";
import { AssignmentCard } from "@/components/assignment-card";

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
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-semibold">Mis entrenos</h1>

      <div className="mb-6">
        <WeeklySummary activities={summaryActivities} />
      </div>

      {groups.length === 0 ? (
        <p className="rounded-md bg-white p-6 text-center text-neutral-600 shadow-sm">
          Aún no tienes entrenos asignados.
        </p>
      ) : (
        <ul className="flex flex-col gap-6">
          {groups.map(([date, items]) => (
            <li key={date} className="flex flex-col gap-2">
              <h2 className="text-xs font-medium uppercase tracking-wide text-neutral-500">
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
  );
}

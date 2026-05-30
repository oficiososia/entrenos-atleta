import Link from "next/link";
import { notFound } from "next/navigation";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { fetchCalendarMonth } from "@/lib/athlete/calendar";
import { AssignmentCard } from "@/components/assignment-card";
import {
  ActivityCard,
  type ActivityForCard,
} from "@/components/strava/activity-card";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ACTIVITY_FIELDS =
  "id, name, sport_type, start_date_local, distance_m, moving_time_s, " +
  "total_elevation_gain, average_speed_ms, average_heartrate, max_heartrate, " +
  "average_watts, max_watts, calories, has_heartrate";

function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function ymOf(date: string): string {
  return date.slice(0, 7);
}

export default async function DayPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();

  const [y, m] = date.split("-").map(Number);
  const supabase = await createClient();

  const [assignments, calendar, looseActivitiesRes] = await Promise.all([
    fetchMyAssignments(),
    fetchCalendarMonth(y, m),
    supabase
      .from("strava_activities")
      .select(ACTIVITY_FIELDS)
      .gte("start_date_local", `${date}T00:00:00`)
      .lte("start_date_local", `${date}T23:59:59`)
      .order("start_date_local", { ascending: true }),
  ]);

  const dayAssignments = assignments.filter((a) => a.scheduled_date === date);
  const matchedIds = new Set<number>(
    dayAssignments.flatMap((a) => a.strava_matches.map((m) => m.activity.id)),
  );
  const dayCell = calendar.days.get(date);
  // Las "loose" son las que no están emparejadas con ningún assignment del día.
  const allActivities = (looseActivitiesRes.data ?? []) as unknown as ActivityForCard[];
  const loose = allActivities.filter((a) => !matchedIds.has(a.id));

  void dayCell; // reservado por si quieres ampliar luego

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={`/calendario?ym=${ymOf(date)}`}
          className="text-sm text-neutral-500 hover:underline"
        >
          ← Volver al calendario
        </Link>
      </div>
      <h1 className="mb-6 text-2xl font-semibold capitalize">
        {formatDateLong(date)}
      </h1>

      {dayAssignments.length === 0 && loose.length === 0 ? (
        <p className="rounded-md bg-white p-6 text-center text-neutral-600 shadow-sm">
          No hay entrenos ni actividades este día.
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {dayAssignments.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-500">
                Entrenos del día
              </h2>
              <ul className="flex flex-col gap-3">
                {dayAssignments.map((a) => (
                  <li key={a.id}>
                    <AssignmentCard a={a} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {loose.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-500">
                Actividades de Strava sin emparejar
              </h2>
              <ul className="flex flex-col gap-2">
                {loose.map((a) => (
                  <li key={a.id}>
                    <ActivityCard
                      activity={a}
                      href={`/strava/actividad/${a.id}`}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

import { Trophy } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAthlete } from "@/lib/auth";
import {
  fetchMyGoalEvents,
  weeksUntil,
  type GoalEvent,
} from "@/lib/athlete/goal-events";
import { todayIso } from "@/lib/athlete/agenda";
import { createClient } from "@/lib/supabase/server";

import { EventForm } from "./event-form";
import { EventRow } from "./event-row";

export const dynamic = "force-dynamic";

const MONTHS_LONG = [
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

function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}

function relativeLabel(eventIso: string, today: string): string {
  if (eventIso < today) return "Pasado";
  if (eventIso === today) return "Hoy";
  const weeks = weeksUntil(eventIso, today);
  if (weeks === 1) return "En 1 semana";
  if (weeks <= 12) return `En ${weeks} semanas`;
  // > 3 meses → muestra meses aproximados
  const months = Math.round(weeks / 4.345);
  if (months <= 12) return `En ${months} meses`;
  return "Más de un año";
}

export default async function ObjetivosPage() {
  const athlete = await requireAthlete();
  const supabase = await createClient();
  const today = todayIso();

  // Carga eventos de los próximos 12 meses (futureOnly) + pasados recientes
  // por si el atleta quiere repasar lo hecho. Para mantenerlo simple: mostramos
  // todos los del atleta ordenados por fecha; el chip "Pasado" diferencia.
  const events = await fetchMyGoalEvents(supabase, athlete.id);

  const future = events.filter((e) => e.event_date >= today);
  const past = events.filter((e) => e.event_date < today);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Trophy
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Objetivos
          </h1>
          <p className="text-sm text-[color:var(--color-fg-subtle)]">
            Carreras A/B/C y tests planificados. Sirven para enfocar el bloque
            de entrenamiento.
          </p>
        </div>
      </header>

      <Card className="mb-6">
        <CardContent className="p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-[color:var(--color-fg)]">
            Añadir nuevo evento
          </h2>
          <EventForm initial={null} />
        </CardContent>
      </Card>

      <section className="mb-6">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
          Próximos
        </h2>
        {future.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="Sin eventos planificados"
            description="Añade tu próxima carrera para enfocar el plan."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {future.map((e: GoalEvent) => (
              <EventRow
                key={e.id}
                event={e}
                relative={relativeLabel(e.event_date, today)}
                dateLabel={formatDateLong(e.event_date)}
              />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            Pasados
          </h2>
          <ul className="flex flex-col gap-3">
            {past
              .slice()
              .reverse()
              .map((e: GoalEvent) => (
                <EventRow
                  key={e.id}
                  event={e}
                  relative="Pasado"
                  dateLabel={formatDateLong(e.event_date)}
                />
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}

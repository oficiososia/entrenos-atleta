import "server-only";

import Link from "next/link";
import { CalendarCheck2, CalendarX2 } from "lucide-react";

import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import {
  dayNum,
  monthName,
  parseIso,
  weekdayLongFromIso,
} from "@/lib/athlete/agenda";
import { EmptyState } from "@/components/ui/empty-state";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

/**
 * Semana sin entrenos. Son DOS situaciones distintas y durante mucho tiempo se
 * contaron como una sola: «tu coach no te ha asignado nada» se le mostraba
 * también al atleta que tiene el plan entero montado y solo espera a que
 * arranque. A quien tiene un Ironman con 38 semanas generadas, decirle que su
 * entrenador no ha hecho nada no es un matiz: es lo contrario de la verdad.
 *
 * Portado tal cual desde la pantalla anterior (`EmptyWeek`), incluido el copy.
 * Lo único que cambia es dónde vive.
 */
export async function HoyEmpty({ todayIso }: { todayIso: string }) {
  const next = await fetchNextScheduledDate(todayIso);

  // Si no se pudo mirar lo que viene, no se puede decir que no viene nada.
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido cargar tus entrenos" />;
  }

  const nextIso = next.iso;
  if (!nextIso) {
    return (
      <EmptyState
        tour="hoy-entreno"
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title="Aún no tienes entrenos"
        description="Cuando tu coach te asigne entrenos aparecerán aquí."
      />
    );
  }

  const days = Math.round(
    (parseIso(nextIso).getTime() - parseIso(todayIso).getTime()) / 86_400_000,
  );
  const weeks = Math.floor(days / 7);
  const cuando =
    days <= 1
      ? "mañana"
      : days < 7
        ? `en ${days} días`
        : weeks === 1
          ? "en 1 semana"
          : `en ${weeks} semanas`;

  return (
    <EmptyState
      tour="hoy-entreno"
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title="Tu plan todavía no ha arrancado"
      description={`Tu primer entreno es el ${weekdayLongFromIso(nextIso)} ${dayNum(nextIso)} de ${monthName(nextIso)} — ${cuando}. Hasta entonces no tienes nada programado.`}
      action={
        <Link
          href={`/calendario?ym=${nextIso.slice(0, 7)}`}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--color-border)] px-4 text-sm font-medium text-[color:var(--color-fg)] transition-colors duration-150 hover:bg-[color:var(--color-surface-2)]"
        >
          Ver el plan completo
        </Link>
      }
    />
  );
}

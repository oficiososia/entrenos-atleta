import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, Activity, Settings } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";
import { IntervalsIcuStatusCard } from "@/components/intervals-icu/status-card";
import { InstallCard } from "@/components/pwa/install-card";

export const metadata: Metadata = {
  title: "Ajustes",
};

/**
 * Ajustes del atleta: cómo recibir los entrenos en el reloj (intervals.icu),
 * cómo instalar la app y el opt-in de avisos push (M5) — el hogar natural de
 * futuras preferencias.
 *
 * Enlazada desde la navegación (`components/layout/nav-config.ts`): antes solo
 * se llegaba escribiendo `/ajustes` a mano, lo que dejaba los avisos push
 * efectivamente escondidos.
 */
export default async function AjustesPage() {
  // Puerta de sesión coherente con el resto de la app (redirige si procede).
  await requireAthlete();
  const intervalsIcu = await getIntervalsIcuStatus();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Settings
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Ajustes
          </h1>
          <p className="text-sm text-[color:var(--color-fg-subtle)]">
            Preferencias y conexiones de tu cuenta.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-6">
        <IntervalsIcuStatusCard configured={intervalsIcu.configured} />
        {/* Va justo antes del opt-in: en iOS los avisos push SOLO funcionan
            con la app instalada, así que este es el paso previo. Si ya está
            instalada, la tarjeta no se renderiza. */}
        <InstallCard />
        <NotificationOptIn />

        {/* Accesos rápidos a pantallas sin pestaña propia en el nuevo marco */}
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[color:var(--color-fg-subtle)]">
            Más opciones
          </h2>
          <div className="flex flex-col gap-2">
            <Link
              href="/mi-semana"
              className="flex items-center gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition-colors hover:bg-[color:var(--color-surface-2)]"
            >
              <CalendarRange className="size-4 shrink-0 text-[color:var(--color-brand)]" aria-hidden />
              Mi semana
            </Link>
            <Link
              href="/zonas"
              className="flex items-center gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition-colors hover:bg-[color:var(--color-surface-2)]"
            >
              <Activity className="size-4 shrink-0 text-[color:var(--color-brand)]" aria-hidden />
              Zonas y umbrales
            </Link>
            <Link
              href="/strava"
              className="flex items-center gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition-colors hover:bg-[color:var(--color-surface-2)]"
            >
              <Activity className="size-4 shrink-0 text-[color:var(--color-strava)]" aria-hidden />
              Strava
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

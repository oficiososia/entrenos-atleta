import type { Metadata } from "next";
import { Settings } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { getIntervalsIcuStatus } from "@/lib/intervals-icu/status";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";
import { IntervalsIcuStatusCard } from "@/components/intervals-icu/status-card";

export const metadata: Metadata = {
  title: "Ajustes",
};

/**
 * Ajustes del atleta: cómo recibir los entrenos en el reloj (intervals.icu) y
 * el opt-in de avisos push (M5) — el hogar natural de futuras preferencias.
 *
 * No está enlazada aún desde la navegación (ver README de m5-push): se llega
 * por URL `/ajustes` mientras la feature termina de encenderse.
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
        <NotificationOptIn />
      </div>
    </div>
  );
}

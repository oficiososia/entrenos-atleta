import type { Metadata } from "next";
import { Settings } from "lucide-react";

import { requireAthlete } from "@/lib/auth";
import { NotificationOptIn } from "@/components/notifications/notification-opt-in";

export const metadata: Metadata = {
  title: "Ajustes",
};

/**
 * Ajustes del atleta. Hoy solo alberga el opt-in de avisos push (M5); es el
 * hogar natural de futuras preferencias del dispositivo.
 *
 * No está enlazada aún desde la navegación (ver README de m5-push): se llega
 * por URL `/ajustes` mientras la feature termina de encenderse.
 */
export default async function AjustesPage() {
  // Puerta de sesión coherente con el resto de la app (redirige si procede).
  await requireAthlete();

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
            Preferencias de este dispositivo.
          </p>
        </div>
      </header>

      <NotificationOptIn />
    </div>
  );
}

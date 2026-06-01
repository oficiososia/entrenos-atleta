import { redirect } from "next/navigation";
import { Activity, Bike, Footprints, Waves } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");

  return (
    <div className="min-h-svh bg-[color:var(--color-bg)] text-[color:var(--color-fg)]">
      <div className="grid min-h-svh lg:grid-cols-2">
        {/* Left: form */}
        <div className="flex flex-col">
          <header className="flex items-center justify-between px-6 py-5">
            <span className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex size-7 items-center justify-center rounded-md bg-[color:var(--color-brand)] text-white">
                <Activity className="size-4" aria-hidden />
              </span>
              Entrenos · Atleta
            </span>
          </header>
          <main className="flex flex-1 items-center justify-center px-6 py-8">
            <div className="w-full max-w-sm">{children}</div>
          </main>
        </div>

        {/* Right: hero decorativo — solo en desktop */}
        <aside
          aria-hidden
          className="relative hidden overflow-hidden lg:flex lg:flex-col lg:items-center lg:justify-center
                     bg-gradient-to-br from-[color:var(--color-brand-soft)] via-[color:var(--color-surface)] to-[color:var(--color-surface-2)]
                     border-l border-[color:var(--color-border-subtle)]"
        >
          {/* Patrón decorativo: discos de zonas */}
          <div className="pointer-events-none absolute inset-0 opacity-60">
            <div
              className="absolute -top-20 -right-16 size-72 rounded-full blur-3xl"
              style={{ background: "var(--zone-5)" }}
            />
            <div
              className="absolute bottom-10 -left-10 size-60 rounded-full blur-3xl opacity-70"
              style={{ background: "var(--zone-3)" }}
            />
            <div
              className="absolute top-1/3 left-1/3 size-40 rounded-full blur-3xl opacity-50"
              style={{ background: "var(--zone-2)" }}
            />
          </div>

          <div className="relative z-10 flex max-w-md flex-col items-center gap-6 px-8 text-center">
            <div className="flex items-center gap-3">
              <DiscChip color="var(--zone-2)">
                <Waves className="size-6" />
              </DiscChip>
              <DiscChip color="var(--zone-3)">
                <Bike className="size-6" />
              </DiscChip>
              <DiscChip color="var(--zone-5)">
                <Footprints className="size-6" />
              </DiscChip>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-[color:var(--color-fg)]">
              Tu plan de entrenamiento, en un sitio.
            </h2>
            <p className="text-sm text-[color:var(--color-fg-muted)]">
              Sincroniza con Strava, sigue tu plan semanal y descubre cómo
              progresas — todo conectado a tu entrenador.
            </p>

            {/* Mini "perfil de zonas" decorativo */}
            <div className="flex w-full max-w-xs items-end gap-1.5">
              {[40, 55, 70, 90, 65, 80, 50].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-sm"
                  style={{
                    height: `${h}px`,
                    background: `var(--zone-${(i % 7) + 1})`,
                  }}
                />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function DiscChip({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex size-12 items-center justify-center rounded-full text-white shadow-sm ring-1 ring-black/5"
      style={{ background: color }}
    >
      {children}
    </div>
  );
}

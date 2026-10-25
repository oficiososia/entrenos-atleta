import { redirect } from "next/navigation";
import { Activity } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { ZONE_CODES, zoneColor } from "@/lib/design/tokens";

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
              <span className="flex size-7 items-center justify-center rounded-md bg-[color:var(--color-brand-solid)] text-[color:var(--color-brand-fg)]">
                <Activity className="size-4" aria-hidden />
              </span>
              Entrenos · Atleta
            </span>
          </header>
          <main className="flex flex-1 items-center justify-center px-6 py-8">
            <div className="w-full max-w-sm">{children}</div>
          </main>
        </div>

        {/* Derecha, solo en escritorio: una frase y un DATO, nada más.
            Hasta el 25-oct aquí había tres manchas de color difuminadas
            (blur-3xl), un degradado violeta y tres discos de disciplina: el
            decorado típico de una pantalla de acceso generada. Ahora es un
            panel neutro con tipografía grande y el perfil de zonas Z1–Z8 en
            sus colores de verdad, que es lo único con significado. */}
        <aside
          aria-hidden
          className="relative hidden border-l border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] lg:flex lg:flex-col lg:justify-end"
        >
          <div className="flex max-w-lg flex-col gap-8 px-14 pb-16">
            <p className="text-[length:var(--fs-1)] font-semibold uppercase tracking-[0.08em] text-[color:var(--color-fg-subtle)]">
              Natación · Ciclismo · Carrera
            </p>
            <h2 className="text-[length:var(--fs-8)] font-semibold leading-tight tracking-tight text-[color:var(--color-fg)]">
              Tu plan de entrenamiento, en un sitio.
            </h2>
            <p className="text-[length:var(--fs-4)] leading-relaxed text-[color:var(--color-fg-muted)]">
              Lo que te pone tu entrenador, lo que haces y cómo progresas.
            </p>

            {/* Perfil de zonas: el color sale de la fuente única
                (`zoneColor`), nunca de un hex a mano. */}
            <div className="flex w-full items-end gap-1 border-b border-[color:var(--color-border)] pb-px">
              {[40, 55, 70, 90, 65, 80, 50, 45].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-[2px]"
                  style={{
                    height: `${h}px`,
                    background: zoneColor(ZONE_CODES[i]),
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


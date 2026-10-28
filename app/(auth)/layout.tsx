import { redirect } from "next/navigation";

import { NexoLogo } from "@/components/brand/nexo-logo";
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
        {/* El formulario: UN bloque centrado con el wordmark (28) encima del
            título. Hasta el 28-oct el wordmark iba suelto arriba a la
            izquierda y el formulario flotaba solo a media pantalla. */}
        <main className="flex items-center justify-center px-6 py-12">
          <div className="flex w-full max-w-sm flex-col gap-10">
            <NexoLogo size={28} />
            <div>{children}</div>
          </div>
        </main>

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
            <p className="text-[length:var(--fs-3)] font-semibold text-[color:var(--color-fg-subtle)]">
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


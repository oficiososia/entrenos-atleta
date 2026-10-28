import type { PasoId } from "@/lib/integraciones/pasos";
import {
  capturaReal,
  pantallasDelPaso,
  parsearCapturas,
} from "@/lib/integraciones/tutorial";

/**
 * La ayuda de cada paso del asistente de Integraciones, bajo su frase
 * (`asistente.tsx`): la CAPTURA REAL de la pantalla de fuera si el entrenador
 * nos la ha pasado (`public/tutorial/<pantalla>.png`), y si no, su línea de
 * texto. Qué pantallas y qué texto viven en `lib/integraciones/tutorial.ts`.
 *
 * Hasta el 28-oct, sin captura se pintaba una maqueta en SVG (barras grises
 * por texto y recuadros naranjas numerados). Se quitó en la revisión de
 * diseño: una pantalla inventada enseña menos que una frase, y el naranja no
 * era de ningún estado del sistema.
 */

const CAPTURAS = parsearCapturas(process.env.NEXT_PUBLIC_TUTORIAL_CAPTURAS);

export function TutorialDelPaso({ paso }: { paso: PasoId }) {
  const pantallas = pantallasDelPaso(paso);
  if (pantallas.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {pantallas.map((p) => {
        const real = capturaReal(p.id, CAPTURAS);
        return real ? (
          <figure key={p.id} className="flex flex-col gap-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- captura opcional de tamaño desconocido; next/image pide medidas */}
            <img
              src={real}
              alt={p.alt}
              loading="lazy"
              decoding="async"
              className="w-full rounded-xl border border-[color:var(--color-border)]"
            />
            <figcaption className="text-sm text-[color:var(--color-fg-muted)]">{p.pie}</figcaption>
          </figure>
        ) : (
          <p key={p.id} className="text-sm text-[color:var(--color-fg-muted)]">
            {p.pie}
          </p>
        );
      })}
    </div>
  );
}

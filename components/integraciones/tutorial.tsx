import type { PasoId } from "@/lib/integraciones/pasos";
import {
  capturaReal,
  pantallasDelPaso,
  parsearCapturas,
} from "@/lib/integraciones/tutorial";

import styles from "./asistente.module.css";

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
    // La forma (radio de control en la captura, la línea en 13/18), en
    // `asistente.module.css`, `.ayuda`.
    <div className={styles.ayuda}>
      {pantallas.map((p) => {
        const real = capturaReal(p.id, CAPTURAS);
        return real ? (
          <figure key={p.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- captura opcional de tamaño desconocido; next/image pide medidas */}
            <img src={real} alt={p.alt} loading="lazy" decoding="async" />
            <figcaption>{p.pie}</figcaption>
          </figure>
        ) : (
          <p key={p.id}>{p.pie}</p>
        );
      })}
    </div>
  );
}

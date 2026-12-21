/**
 * Integraciones SIN alta de OAuth en intervals.icu (hoy, 21-dic-2026): en el
 * sitio del asistente de cuatro pasos, que no se podía terminar («Ya lo he
 * hecho» → «Vuelve a probar» para siempre), una tarjeta que dice la verdad y
 * lo que sí funciona. La elige `app/(app)/integraciones/page.tsx` con
 * `EstadoDelReloj.conectable` (`lib/intervals-icu/reloj-automatico.ts`); con
 * alta, vuelve el asistente.
 *
 *  1. «La conexión automática llegará pronto»: con la insignia «Pronto», sin
 *     botón que no lleve a ninguna parte.
 *  2. Quien se enlazó a mano antes del 20-dic no ve «Conectado»: se le dice
 *     que ese enlace está en pausa (no manda ni trae nada).
 *  3. Los dos caminos de mientras, como filas de ajustes: «Descargar para mi
 *     reloj» (a la ayuda de cómo importarlo) y «Subir actividad» (abre la hoja
 *     de subida en Actividades, `?subir=1`).
 *
 * Solo pinta: no lee nada.
 */
import { Download, Upload, Watch } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CLASE_LISTA, CLASE_ROTULO, FilaDeAjustes } from "@/components/cuenta/lista-de-ajustes";

export function RelojAMano({ enlazadoAntes }: { enlazadoAntes: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="reloj-a-mano-titulo" className="vidrio relleno-tarjeta flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[color:var(--color-surface-2)] text-[color:var(--color-fg-muted)]">
            <Watch className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="reloj-a-mano-titulo"
                className="text-[length:var(--fs-6)] font-extrabold leading-tight tracking-[-0.01em] text-[color:var(--color-fg)]"
              >
                Conexión automática
              </h2>
              <Badge tone="neutral">Pronto</Badge>
            </div>
            <p className="text-[length:var(--fs-4)] leading-relaxed text-[color:var(--color-fg-muted)]">
              Estamos terminando el alta con intervals.icu. Cuando esté, conectarás tu reloj una vez y tus entrenos
              llegarán solos. Hasta entonces, nada se manda ni se trae solo.
            </p>
            {enlazadoAntes ? (
              <p className="text-[length:var(--fs-4)] leading-relaxed text-[color:var(--color-fg-muted)]">
                Tu enlace de antes con intervals.icu está en pausa: ahora mismo no manda ni trae nada.
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section aria-labelledby="reloj-a-mano-mientras">
        <h2 id="reloj-a-mano-mientras" className={CLASE_ROTULO}>
          Mientras tanto
        </h2>
        <div className={CLASE_LISTA}>
          <FilaDeAjustes
            href="/ayuda/reloj"
            icono={Download}
            titulo="Descargar para mi reloj"
            detalle="Cada entreno, en .FIT o .ZWO con tus zonas"
          />
          <FilaDeAjustes
            href="/actividades?subir=1"
            icono={Upload}
            titulo="Subir actividad"
            detalle="Tu .FIT se casa con su sesión"
          />
        </div>
      </section>
    </div>
  );
}

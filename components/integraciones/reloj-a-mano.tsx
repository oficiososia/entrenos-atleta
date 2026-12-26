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
 * Con la base de iPhone (23-dic-2026) son dos grupos lisos de filas, como el
 * resto de Ajustes: «Tu reloj» (la fila «Conexión automática» con su estado,
 * «Pronto», a la derecha, y la explicación en el pie) y «Mientras tanto».
 * Antes era una tarjeta de vidrio con el título en la fuente gruesa.
 *
 * Solo pinta: no lee nada.
 */
import { Download, Upload, Watch } from "lucide-react";

import k from "@/components/cuenta/ajustes.module.css";
import v from "@/components/cuenta/subpantallas.module.css";
import { ContenidoDeFila, FilaDeAjustes, GrupoDeAjustes, GruposDeAjustes } from "@/components/cuenta/lista-de-ajustes";

export function RelojAMano({ enlazadoAntes }: { enlazadoAntes: boolean }) {
  return (
    <GruposDeAjustes>
      <GrupoDeAjustes
        id="reloj-a-mano-titulo"
        titulo="Tu reloj"
        pie={
          <>
            Estamos terminando el alta con intervals.icu. Cuando esté, conectarás tu reloj una vez y tus entrenos
            llegarán solos. Hasta entonces, nada se manda ni se trae solo.
            {enlazadoAntes ? " Tu enlace de antes con intervals.icu está en pausa: ahora mismo no manda ni trae nada." : null}
          </>
        }
      >
        {/* No lleva a ninguna parte: no es un enlace ni tiene chevron. */}
        <div className={k.fila} data-color="noche">
          <ContenidoDeFila
            icono={Watch}
            titulo="Conexión automática"
            chevron={false}
            derecha={<span className={v.chip}>Pronto</span>}
          />
        </div>
      </GrupoDeAjustes>

      <GrupoDeAjustes id="reloj-a-mano-mientras" titulo="Mientras tanto">
        <FilaDeAjustes
          href="/ayuda/reloj"
          icono={Download}
          color="azul"
          titulo="Descargar para mi reloj"
          detalle="Cada entreno, en .FIT o .ZWO con tus zonas"
        />
        <FilaDeAjustes
          href="/actividades?subir=1"
          icono={Upload}
          color="verde"
          titulo="Subir actividad"
          detalle="Tu .FIT se casa con su sesión"
        />
      </GrupoDeAjustes>
    </GruposDeAjustes>
  );
}

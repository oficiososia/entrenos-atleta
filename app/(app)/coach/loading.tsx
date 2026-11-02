import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";
import { Cielo } from "@/components/layout/cielo";
import { Pantalla } from "@/components/layout/transiciones";

import styles from "@/components/coach-chat/coach-chat.module.css";

/**
 * loading.tsx — esqueleto de carga del canal coach↔atleta.
 *
 * Aparece mientras `page.tsx` espera los datos (historial + nombre del coach).
 * Imita la estructura de la pantalla real: cabecera + burbujas + compositor.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * POR QUÉ YA NO HAY UN SOLO `style={{}}` DE MAQUETA NI UN `<style>` AQUÍ
 * ─────────────────────────────────────────────────────────────────────────
 * Estaba escrito entero en línea, y eso traía dos problemas distintos:
 *
 *  1. El `<style>` del final inyectaba `@keyframes pulse` SIN prefijo, o sea
 *     en el espacio de nombres global de toda la aplicación. Cualquier otro
 *     `pulse` de cualquier otra hoja —el `animate-pulse` de Tailwind se llama
 *     exactamente así— pisaba a este o al revés según qué CSS entrara último.
 *     Ahora no hay keyframes propios: cada caja lleva el `.esqueleto` común
 *     (`app/globals.css`), el brillo de todos los esqueletos de la app.
 *
 *  2. La maqueta estaba copiada A MANO de la vista real. Un esqueleto que
 *     duplica las medidas de la pantalla que imita se desincroniza a la
 *     primera —es literalmente el salto de 96px que la auditoría midió en
 *     `app/(app)/loading.tsx`—, y esta pantalla acaba de estrenar vista de
 *     escritorio, así que el esqueleto se habría quedado en el móvil para
 *     siempre. Aquí se REUTILIZAN las clases de maqueta del componente real
 *     (`.view`, `.head`, `.desliza`, `.log`, `.list`, `.row`,
 *     `.rowMine`, `.rowTheirs`, `.bar`, `.form`, y el mismo `<Cielo>`) y solo se aportan las cajas grises. La geometría no
 *     puede desincronizarse porque es la misma regla, media queries incluidas.
 */

/**
 * Las cuatro burbujas de relleno. El ancho y el lado son DATOS de cada una
 * —no reglas de maqueta—, así que se quedan en línea: no hay nada que una
 * `@media` pudiera querer decir sobre ellos, y el `min(82%, 520px)` que `.row`
 * pone a partir de 640px ya los acota en tablet y en escritorio. Los cuatro
 * porcentajes están elegidos para no rozar ese tope: hasta el más ancho (72%)
 * se queda en ~518px de los 720 de `--chat-col`, así que ninguna burbuja de
 * relleno se recorta contra el `min()`.
 */
const BURBUJAS = [
  { ancho: "65%", mia: false },
  { ancho: "48%", mia: true },
  { ancho: "72%", mia: false },
  { ancho: "55%", mia: true },
];

export default function CoachLoading() {
  return (
    <Pantalla>
      <div className={styles.view}>
        <Cielo alto="corto" />

        {/* Cabecera */}
        <div className={styles.head}>
          <div className={cn("esqueleto", styles.skelAvatar, styles.pulsoCielo)} />
          <div className={styles.skelIdentity}>
            <div className={cn("esqueleto", styles.skelNombre, styles.pulsoCielo)} />
            <div className={cn("esqueleto", styles.skelEstado, styles.pulsoCielo)} />
          </div>
        </div>

        {/* Burbujas y compositor, en el mismo scroll que usa el hilo real */}
        <div className={styles.desliza}>
          <div className={styles.log}>
            <div className={styles.list}>
              {BURBUJAS.map(({ ancho, mia }, i) => (
                <div
                  key={ancho}
                  className={cn(
                    "esqueleto",
                    styles.row,
                    mia ? styles.rowMine : styles.rowTheirs,
                    styles.skelBurbuja,
                    styles.pulso,
                  )}
                  style={
                    {
                      width: ancho,
                      // El desfase por burbuja es lo que convierte cuatro brillos
                      // a la vez en una onda que se lee como «cargando».
                      "--brillo-retraso": `${i * 0.12}s`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          </div>

          <div className={styles.bar}>
            <div className={styles.form}>
              <div className={cn("esqueleto", styles.skelCampo, styles.pulso)} />
              <div className={cn("esqueleto", styles.skelEnviar, styles.pulso)} />
            </div>
          </div>
        </div>
      </div>
    </Pantalla>
  );
}

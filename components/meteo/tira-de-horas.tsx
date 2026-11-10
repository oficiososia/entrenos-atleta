import { Sunrise, Sunset } from "lucide-react";

import type { ElementoDeLaTira } from "@/lib/meteo/tira-de-horas";
import { DesplazableHorizontal } from "@/components/ui/desplazable-horizontal";

import { IconoDelTiempoColor } from "./icono-del-tiempo";
import styles from "./vista-del-tiempo.module.css";

/**
 * LA TIRA DE LAS PRÓXIMAS HORAS (encargo 6, 2-nov-2026: sustituye a la tabla
 * hora a hora): una fila que se desliza de lado, como en las apps del tiempo.
 * Por hora: la hora, el icono con color, la temperatura y el % de lluvia solo
 * si llueve; el amanecer y el atardecer, insertados en su sitio; las horas de
 * la mejor hora de una sesión, con un subrayado dorado (la «menos mala», en
 * blanco: no se presenta como buena). Todo llega hecho de
 * `tiraDeHoras` (`lib/meteo/tira-de-horas.ts`).
 *
 * Accesible: una lista con su nombre; cada elemento, con su `aria-label`
 * entero. Va en la fila deslizable común (`DesplazableHorizontal`, pulido
 * 9-nov-2026, T-05): desvanecido y flecha por el lado donde hay más horas
 * (antes la tira se cortaba en seco, sin barra en el móvil), las flechas como
 * botones con nombre para el teclado y el imán en cada hora. Sin hooks.
 */
export function TiraDeHoras({ elementos, titulo }: { elementos: readonly ElementoDeLaTira[]; titulo: string }) {
  return (
    <DesplazableHorizontal
      etiqueta={`Hora a hora, ${titulo.toLowerCase()}`}
      anteriores="Ver horas anteriores"
      siguientes="Ver horas siguientes"
      tono="cielo"
    >
      {/* La lista entera es el hijo de la pista; el imán va en cada hora (`.hora`). */}
      <ol className={styles.tira}>
        {elementos.map((e) =>
          e.tipo === "hora" ? (
            <li
              key={e.clave}
              className={styles.hora}
              data-ahora={e.etiqueta === "Ahora" || undefined}
              data-mejor={e.mejor ?? undefined}
              aria-label={`${e.nombre}${e.mejor === "buena" ? ", mejor hora para tu sesión" : e.mejor ? ", la menos mala para tu sesión" : ""}`}
            >
              <span className={styles.horaEtiqueta} aria-hidden>
                {e.etiqueta}
              </span>
              <span className={styles.horaCielo} aria-hidden>
                <IconoDelTiempoColor icono={e.icono} className={styles.horaIcono} />
                <span className={styles.horaLluvia}>{e.probLluviaPct != null ? `${e.probLluviaPct} %` : ""}</span>
              </span>
              <span className={styles.horaGrados} aria-hidden>
                {Math.round(e.temperaturaC)}°
              </span>
            </li>
          ) : (
            <li key={e.clave} className={styles.hora} data-luz={e.que} aria-label={e.nombre}>
              <span className={styles.horaEtiqueta} aria-hidden>
                {e.hora}
              </span>
              <span className={styles.horaCielo} aria-hidden>
                {e.que === "amanecer" ? <Sunrise className={styles.horaSol} /> : <Sunset className={styles.horaSol} />}
                <span className={styles.horaLluvia} />
              </span>
              <span className={styles.horaGrados} aria-hidden>
                {e.que === "amanecer" ? "Amanece" : "Anochece"}
              </span>
            </li>
          ),
        )}
      </ol>
    </DesplazableHorizontal>
  );
}

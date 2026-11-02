"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

import styles from "./hoy.module.css";

/**
 * LA CELEBRACIÓN MEDIA de Amanecer (2-nov-2026): el sello en oro («¡Bien,
 * Carla!») y un confeti dorado que sale de detrás. Es UNO de los dos momentos
 * que celebran en Nexo (el otro, ganar una insignia); nada más lo hace.
 *
 * Quien la pinta usa `useCelebracion` (abajo), con el «hecho» recién
 * confirmado de `useEstadoDeLaSesion`: «Hoy» (`hoy-screen.tsx`), encima de la
 * tarjeta, y el «Marcar hecho» del detalle del día
 * (`components/agenda/estado-de-la-sesion.tsx`). Se monta una vez por
 * celebración (el hook le cambia la `key`) y se desvanece sola.
 *
 * Decorativa (`aria-hidden`): lo hecho ya lo dicen el botón, el chip y el
 * aviso con «Deshacer». Con reduced-motion el sello solo aparece y se funde, y
 * el confeti no sale (ver `.confeti` en `hoy.module.css`).
 */

/** Las piezas del confeti. Fijas (no `Math.random`): mismo vuelo en cada render. */
const PIEZAS = Array.from({ length: 28 }, (_, i) => {
  // Un abanico hacia arriba, de -150° a -30°, con el alcance y el giro
  // repartidos por la proporción áurea para que no se lea como una rejilla.
  const t = (i * 0.618034) % 1;
  const angulo = ((-150 + t * 120) * Math.PI) / 180;
  const alcance = 14 + ((i * 7) % 11) * 2.2; // en pasos de `--mov-y`
  return {
    dx: Math.round(Math.cos(angulo) * alcance * 10) / 10,
    dy: Math.round(Math.sin(angulo) * alcance * 10) / 10,
    giro: ((i * 137) % 360) + 180,
    tono: i % 4,
    retardo: (i % 5) * 20,
  };
});

export function Celebracion({ texto, alAcabar }: { texto: string; alAcabar?: () => void }) {
  return (
    <span className={styles.celebracion} aria-hidden>
      <span className={styles.confeti}>
        {PIEZAS.map((p, i) => (
          <i
            key={i}
            data-tono={p.tono}
            style={
              {
                "--dx": p.dx,
                "--dy": p.dy,
                "--giro": `${p.giro}deg`,
                animationDelay: `${p.retardo}ms`,
              } as CSSProperties
            }
          />
        ))}
      </span>
      {/* El sello es lo último en irse (el confeti acaba antes): su final es el de la celebración. */}
      <b className={styles.sello} onAnimationEnd={alAcabar}>
        {texto}
      </b>
    </span>
  );
}

/**
 * UNA celebración por cada vez que el servidor confirma «hecho»: `recien`
 * (el de `useEstadoDeLaSesion`) pasa a tener valor. Se cuenta al pintar, sin
 * efecto: cada cuenta nueva es una `key` nueva y la animación vuelve a
 * empezar. Devuelve lo que hay que pintar dentro de la caja posicionada que la
 * contiene mientras dura, y `null` cuando acaba.
 *
 * `aqui`: si quien la pide es el sitio donde se pulsó (la tarjeta del día
 * tiene dos «Marcar hecho» y solo celebra el que se ve). Cuenta lo que valga
 * en el momento de confirmarse.
 */
export function useCelebracion(recien: unknown, nombre: string | null, aqui = true): ReactNode {
  const [recienVisto, setRecienVisto] = useState(recien);
  const [cuenta, setCuenta] = useState(0);
  const [viva, setViva] = useState(false);
  if (recien !== recienVisto) {
    setRecienVisto(recien);
    if (recien && aqui) {
      setCuenta((n) => n + 1);
      setViva(true);
    }
  }
  if (!viva) return null;
  return <Celebracion key={cuenta} texto={nombre ? `¡Bien, ${nombre}!` : "¡Bien!"} alAcabar={() => setViva(false)} />;
}

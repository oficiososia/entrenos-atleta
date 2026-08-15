"use client";

import { useEffect, useState } from "react";
import { Thermometer } from "lucide-react";

import { calcularAjusteCalorHoy } from "./ajuste-calor-actions";
import type { VistaAjusteCalor } from "./ajuste-calor";
import styles from "./hoy.module.css";

/**
 * Ajuste de ritmo por calor de la sesión de carrera en foco de HOY (nunca de
 * otro día: la ubicación y el WBGT son de "ahora mismo", no tienen sentido
 * para un `?day=` que no sea hoy). El padre (`HoyScreen`) ya filtra por
 * disciplina/estado/día antes de montar este componente — aquí no hay que
 * repetir esa condición, solo pedir el permiso de ubicación y pintar lo que
 * vuelva.
 *
 * MISMO patrón de geolocalización que `app/(app)/tramos/buscador-tramos.tsx`
 * (`getCurrentPosition` con `enableHighAccuracy:false`, 15 s de timeout, 5
 * min de caché) — la diferencia es que aquí NO hay botón: se pide sola al
 * montar, porque el valor es justo "que aparezca sin que el atleta tenga que
 * pedirlo". Si no hay geolocalización, o el atleta la deniega, o falla la
 * red, o el WBGT cae en el rango óptimo: el componente no pinta nada y "Hoy"
 * queda exactamente igual que sin él. Nunca un error visible, nunca un hueco
 * reservado (ver la nota de CLS en `app/(app)/zonas/page.tsx`: reservar sitio
 * para algo que casi nunca llega es una promesa falsa).
 */
export function AjusteCalorBanner({
  ritmoObjetivoSKm,
  esContinua,
}: {
  /** `null` cuando la sesion se prescribe por tiempo y no tiene metros. */
  ritmoObjetivoSKm: number | null;
  /** Sesion de un solo tramo. Ver `esSesionContinua`. */
  esContinua: boolean;
}) {
  const [ajuste, setAjuste] = useState<VistaAjusteCalor | null>(null);

  useEffect(() => {
    let cancelado = false;

    if (!("geolocation" in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        if (cancelado) return;

        // Redondeo a 2 decimales ANTES de mandarla: la rejilla del modelo es
        // de ~7 km, así que más precisión no cambia la respuesta y solo
        // cuesta privacidad (mismo criterio que `redondearCoordenada` en
        // `lib/meteo/open-meteo.ts` — no se importa esa función aquí porque
        // el fichero lleva `import "server-only"` y rompería el bundle de
        // cliente; es la misma cuenta, `Math.round(x * 100) / 100`).
        const lat = Math.round(posicion.coords.latitude * 100) / 100;
        const lon = Math.round(posicion.coords.longitude * 100) / 100;

        calcularAjusteCalorHoy({
          lat,
          lon,
          discipline: "carrera",
          ritmoObjetivoSKm,
          esContinua,
        })
          .then((resultado) => {
            if (!cancelado) setAjuste(resultado);
          })
          .catch((e) => {
            // Regla de la casa: los errores no se tragan (se loguean), pero
            // tampoco pueden tumbar "Hoy" — nunca se propaga al render.
            console.warn(
              "[hoy.ajusteCalor] fallo llamando a la server action:",
              e,
            );
          });
      },
      () => {
        // Sin permiso, sin GPS, timeout... no pasa nada: "Hoy" sigue exactamente
        // igual que si este componente no existiera. No se pinta ni un aviso de
        // error — el atleta no pidió esto explícitamente, así que no se le
        // reclama nada por no dárnoslo.
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 },
    );

    return () => {
      cancelado = true;
    };
  }, [ritmoObjetivoSKm, esContinua]);

  if (!ajuste) return null;

  return (
    <div
      className={styles.dondeEntrenar}
      style={{ ["--disc" as string]: "var(--color-warning)" }}
      role="note"
    >
      <span className={styles.dondeEntrenarIcon}>
        <Thermometer className="size-4.5" aria-hidden />
      </span>
      <span className={styles.dondeEntrenarTexto}>
        <span className={styles.dondeEntrenarTitulo}>
          {ajuste.ritmos
            ? `Con este calor, ${ajuste.ritmos.ajustadoLabel} en vez de ${ajuste.ritmos.objetivoLabel}`
            : `Con este calor, unos ${ajuste.penalizacionLabel} más lento de lo que marca tu plan`}
        </span>
        <span className={styles.dondeEntrenarDetalle}>
          {/* En una sesión con tramos NO se dan cifras: el ritmo medio mezcla el
              trabajo con las recuperaciones y no es el objetivo de nada. Se da
              el porcentaje, que sí vale para cualquier tramo. */}
          {ajuste.ritmos
            ? `WBGT ${ajuste.wbgtLabel} · unos ${ajuste.penalizacionLabel} más lento. `
            : `WBGT ${ajuste.wbgtLabel} · aplícalo a cada tramo, no al conjunto. `}
          Estimación a la baja: sale de corredores de élite en competición, así que a un
          ritmo popular probablemente le haga falta más margen todavía.
          {ajuste.confianzaBaja && " Humedad baja hoy: el modelo puede errar más de 1 °C."}
        </span>
      </span>
    </div>
  );
}

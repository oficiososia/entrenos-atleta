"use client";

import { useEffect, useState } from "react";
import { Thermometer } from "lucide-react";

import { calcularAjusteCalorHoy } from "./ajuste-calor-actions";
import type { VistaAjusteCalor } from "./ajuste-calor";
import styles from "./hoy.module.css";

/**
 * Ajuste de ritmo por calor de la sesión de carrera en foco de HOY (nunca de
 * otro día: el WBGT es de "ahora mismo", no tiene sentido para un `?day=` que
 * no sea hoy). El padre (`HoyScreen`) ya filtra por disciplina/estado/día
 * antes de montar este componente — aquí no hay que repetir esa condición.
 *
 * NO TOCA LA GEOLOCALIZACIÓN (1-nov-2026). El sitio lo decide el servidor con
 * la misma regla que el tiempo de «Hoy» (`posicionDelTiempo`, ver
 * `ajuste-calor-actions.ts`): la ubicación del dispositivo solo si el atleta
 * activó «Usar mi ubicación» (`components/meteo/ubicacion-del-dispositivo.ts`,
 * que nunca saca el diálogo del navegador) y, si no, su sitio principal
 * guardado. Antes este banner pedía el GPS solo al montar, sin botón: abrir
 * «Hoy» bastaba para que saltara el permiso del navegador.
 *
 * Si no hay sitio, falla la red o el WBGT cae en el rango óptimo, no pinta
 * nada y "Hoy" queda exactamente igual que sin él. Nunca un error visible,
 * nunca un hueco reservado (ver la nota de CLS en `app/(app)/zonas/page.tsx`).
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

    calcularAjusteCalorHoy({ discipline: "carrera", ritmoObjetivoSKm, esContinua })
      .then((resultado) => {
        if (!cancelado) setAjuste(resultado);
      })
      .catch((e) => {
        // Regla de la casa: los errores no se tragan (se loguean), pero
        // tampoco pueden tumbar "Hoy" — nunca se propaga al render.
        console.warn("[hoy.ajusteCalor] fallo llamando a la server action:", e);
      });

    return () => {
      cancelado = true;
    };
  }, [ritmoObjetivoSKm, esContinua]);

  if (!ajuste) return null;

  return (
    <div
      className={`vidrio ${styles.dondeEntrenar}`}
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

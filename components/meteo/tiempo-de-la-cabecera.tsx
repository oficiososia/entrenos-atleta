import "server-only";

import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { posicionDelTiempo } from "@/lib/meteo/posicion-del-tiempo";
import { enMadrid } from "@/lib/meteo/prevision-del-dia";
import { ICONO_DICHO } from "@/lib/meteo/resumen-del-dia";
import { leerLosProximosDias } from "@/lib/meteo/tiempo-del-dia";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * EL TIEMPO EN LA CABECERA DE «HOY» (decisión del entrenador, 1-nov-2026): a la
 * derecha del saludo (debajo en el móvil), el icono y la temperatura de AHORA
 * (la franja de la hora actual de Madrid), la máxima y la mínima de hoy, el %
 * de lluvia del día solo si llueve y el sitio, con un chevron. Es un enlace a
 * la vista completa en el día de hoy (`/tiempo/HOY`).
 *
 * Sin localidad guardada no sale nada (ya invita a guardarla «Próximos días»).
 * Si Open-Meteo falla, tampoco: la cabecera no es sitio para un aviso, y
 * «Próximos días», debajo, ya lo dice. Se suspende sola: no frena el saludo.
 * Lee la MISMA petición de 7 días que «Próximos días» (misma caché).
 */
export function TiempoDeLaCabecera() {
  return (
    <Suspense fallback={null}>
      <TiempoConDatos />
    </Suspense>
  );
}

async function TiempoConDatos() {
  const p = await posicionDelTiempo();
  if (!p) return null;
  // «Alcobendas» o «Donde estás» (si concedió «usar mi ubicación» y está lejos).
  const sitio = p.origen === "dispositivo" ? "Donde estás" : p.guardada.nombre;
  const t = await leerLosProximosDias({ lat: p.lat, lon: p.lon });
  if (t.estado === "error") return null;
  const hoy = enMadrid(new Date()).fecha;
  const r = t.dias.find((d) => d.fecha === hoy);
  if (!r) return null;
  const ahora = t.ahora;
  const lluvia = r.llueve && r.probLluviaPct != null ? `${Math.round(r.probLluviaPct)} %` : null;
  const dicho = [
    ahora ? `Ahora ${Math.round(ahora.temperaturaC)} grados${ahora.icono ? `, ${ICONO_DICHO[ahora.icono]}` : ""}` : null,
    `máxima ${Math.round(r.maxC)}, mínima ${Math.round(r.minC)}`,
    lluvia ? `lluvia ${lluvia}` : null,
    p.origen === "dispositivo" ? "donde estás" : `en ${p.guardada.nombre}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Link
      href={`/tiempo/${hoy}`}
      transitionTypes={IR_AL_DETALLE}
      className={`pulsable ${styles.cabecera}`}
      data-llueve={r.llueve || undefined}
      aria-label={`El tiempo: ${dicho}`}
    >
      <IconoDelTiempoVista icono={ahora?.icono ?? r.icono} className={styles.cabeceraIcono} />
      <span className={styles.cabeceraAhora} aria-hidden>
        {ahora ? `${Math.round(ahora.temperaturaC)}°` : `${Math.round(r.maxC)}°`}
      </span>
      <span className={styles.cabeceraDatos} aria-hidden>
        <span>
          <span className={styles.cabeceraMax}>{Math.round(r.maxC)}°</span>
          <span className={styles.cabeceraMin}>/{Math.round(r.minC)}°</span>
          {lluvia && <span className={styles.cabeceraLluvia}> · {lluvia}</span>}
        </span>
        <span className={styles.cabeceraSitio}>{sitio}</span>
      </span>
      <ChevronRight className={styles.cabeceraChevron} aria-hidden />
    </Link>
  );
}

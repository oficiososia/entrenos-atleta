import "server-only";

import { Suspense } from "react";
import Link from "next/link";
import { Wind } from "lucide-react";

import { weekdayIndex } from "@/lib/athlete/agenda";
import { fetchMyAssignments } from "@/lib/athlete/queries";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { getCurrentAthlete } from "@/lib/auth";
import { localidadGuardada } from "@/lib/meteo/localidad";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { DIAS_DE_PREVISION, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { etiquetaDelResumen, vientoCorto, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";
import { llevaTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { leerLosProximosDias } from "@/lib/meteo/tiempo-del-dia";
import { CabezaDeSeccion } from "@/components/hoy/cabeza-de-seccion";
import { DIA_LARGO, INICIALES } from "@/components/calendario/labels";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";

import { IconoDelTiempoVista } from "./icono-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * «PRÓXIMOS DÍAS» — la sección de «Hoy» con el tiempo de hoy y los seis días
 * siguientes (decisión del entrenador, 1-nov-2026): una rejilla de 7 columnas
 * (día, icono, máxima, mínima, % de lluvia y el viento si es fuerte), con los
 * días que tienen una sesión PENDIENTE AL AIRE LIBRE resaltados. Cada día lleva
 * a su detalle (`/calendario/dia/FECHA`), donde está la tira por horas.
 *
 * Las cifras salen de `resumen-del-dia.ts` (las mismas horas útiles y la misma
 * regla de lluvia que la tira por horas); los siete días, de UNA llamada a
 * Open-Meteo (`leerLosProximosDias`). Con la localidad guardada se pinta en el
 * servidor; sin ella, una línea que lleva a guardarla (aquí no se pide GPS).
 * Un fallo se dice y no tumba «Hoy».
 */
export function ProximosDias() {
  return (
    <section aria-labelledby="hoy-proximos-dias">
      <CabezaDeSeccion id="hoy-proximos-dias" titulo="Próximos días" />
      <Suspense fallback={<div className={styles.esperandoDias} aria-hidden />}>
        <ProximosDiasConDatos />
      </Suspense>
    </section>
  );
}

async function ProximosDiasConDatos() {
  const localidad = localidadGuardada(await getCurrentAthlete());
  if (!localidad) {
    return (
      <p className={`${styles.caja} ${styles.texto}`}>
        <Link href="/ajustes/tiempo">Guarda tu localidad</Link>
      </p>
    );
  }

  const hoy = enMadrid(new Date()).fecha;
  const [tiempo, sesiones] = await Promise.all([
    leerLosProximosDias({ lat: localidad.lat, lon: localidad.lon }),
    // Solo para resaltar: si falla, `fetchMyAssignments` devuelve [] y lo loguea.
    fetchMyAssignments({ from: hoy, to: sumarDias(hoy, DIAS_DE_PREVISION - 1) }),
  ]);
  if (tiempo.estado === "error") {
    return (
      <p role="alert" className={`${styles.caja} ${styles.texto}`}>
        No se ha podido cargar el tiempo.
      </p>
    );
  }

  const conSesion = new Set(
    sesiones.filter((s) => s.status === "planned" && llevaTiempo(s)).map((s) => s.scheduled_date),
  );

  return (
    <div className={styles.caja}>
      <ol className={styles.dias}>
        {tiempo.dias.map((r) => (
          <DiaDelTiempo key={r.fecha} r={r} hoy={hoy} conSesion={conSesion.has(r.fecha)} />
        ))}
      </ol>
      <p className={styles.pie}>
        En {localidad.nombre} ·{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
          {ATRIBUCION_OPEN_METEO_ENLACE}
        </a>
      </p>
    </div>
  );
}

function DiaDelTiempo({ r, hoy, conSesion }: { r: ResumenDelDia; hoy: string; conSesion: boolean }) {
  const i = weekdayIndex(r.fecha);
  const numero = Number(r.fecha.slice(8, 10));
  const nombre = `${r.fecha === hoy ? "Hoy, " : ""}${DIA_LARGO[i]} ${numero}`;
  return (
    <li className={styles.diaItem}>
      <Link
        href={`/calendario/dia/${r.fecha}`}
        transitionTypes={IR_AL_DETALLE}
        className={`pulsable ${styles.diaDelTiempo}`}
        data-sesion={conSesion || undefined}
        data-llueve={r.llueve || undefined}
        aria-label={`${etiquetaDelResumen(r, nombre)}${conSesion ? ", con sesión al aire libre" : ""}`}
      >
        <span className={styles.diaEtiqueta} aria-hidden>
          {INICIALES[i]} {numero}
        </span>
        <IconoDelTiempoVista icono={r.icono} className={styles.diaIcono} />
        <span className={styles.diaMax} aria-hidden>
          {Math.round(r.maxC)}°
        </span>
        <span className={styles.diaMin} aria-hidden>
          {Math.round(r.minC)}°
        </span>
        <span className={styles.diaLluvia} aria-hidden>
          {r.probLluviaPct != null ? `${Math.round(r.probLluviaPct)} %` : "—"}
        </span>
        {r.viento && (
          <span className={styles.diaViento} aria-hidden>
            <Wind className={styles.diaVientoIcono} />
            {vientoCorto(r.viento)}
          </span>
        )}
      </Link>
    </li>
  );
}

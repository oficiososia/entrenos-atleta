import "server-only";

import { Suspense } from "react";
import Link from "next/link";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { getCurrentAthlete } from "@/lib/auth";
import { localidadGuardada } from "@/lib/meteo/localidad";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { DIAS_DE_PREVISION, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { llevaTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { textoDelSitio } from "@/lib/meteo/tiempo-de-la-sesion";
import { leerLosProximosDias } from "@/lib/meteo/tiempo-del-dia";
import { CabezaDeSeccion } from "@/components/hoy/cabeza-de-seccion";

import { DiasDelTiempo } from "./dias-del-tiempo";
import { PieDelTiempo } from "./pie-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * «PRÓXIMOS DÍAS» — la sección de «Hoy» con el tiempo de hoy y los seis días
 * siguientes (decisión del entrenador, 1-nov-2026): una rejilla de 7 columnas
 * (día, icono, máxima, mínima, % de lluvia y el viento si es fuerte), con los
 * días que tienen una sesión PENDIENTE AL AIRE LIBRE resaltados. Cada día abre
 * la vista completa del tiempo en ese día (`/tiempo/FECHA`, desde el
 * 1-nov-2026; antes llevaba al detalle del calendario). La rejilla es
 * `dias-del-tiempo.tsx`, la misma del selector de la vista completa.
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
      <DiasDelTiempo dias={tiempo.dias} hoy={hoy} conSesion={conSesion} />
      <PieDelTiempo sitio={textoDelSitio(localidad.nombre)} atribucion={ATRIBUCION_OPEN_METEO_ENLACE} />
    </div>
  );
}

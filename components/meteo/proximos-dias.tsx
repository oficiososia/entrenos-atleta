import "server-only";

import { Suspense } from "react";

import { fetchMyAssignments } from "@/lib/athlete/queries";
import { sumarDias } from "@/lib/athlete/vista-del-calendario";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { posicionDelTiempo } from "@/lib/meteo/posicion-del-tiempo";
import { DIAS_DE_PREVISION, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { llevaTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { leerLosProximosDias } from "@/lib/meteo/tiempo-del-dia";
import { CabezaDeSeccion } from "@/components/hoy/cabeza-de-seccion";

import { TiempoSinCargar } from "./aviso-del-tiempo";
import { DiasDelTiempo } from "./dias-del-tiempo";
import { InvitacionAlTiempo } from "./invitacion-al-tiempo";
import { PieDelTiempo } from "./pie-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * «PRÓXIMOS DÍAS» — la sección de «Hoy» con el tiempo de hoy y los seis días
 * siguientes (decisión del entrenador, 1-nov-2026): una rejilla de 7 columnas
 * (día, icono, máxima, mínima, % de lluvia y el viento si es fuerte), con los
 * días que tienen una sesión PENDIENTE AL AIRE LIBRE resaltados. Cada día abre
 * la vista completa del tiempo en ese día (`/tiempo/FECHA`). La rejilla es
 * `dias-del-tiempo.tsx`, la misma del selector de la vista completa.
 *
 * Las cifras salen de `resumen-del-dia.ts`; los siete días, de UNA llamada a
 * Open-Meteo (`leerLosProximosDias`), del sitio que diga `posicionDelTiempo`.
 *
 * SIN LOCALIDAD GUARDADA (1-nov-2026, «supercutre» con dos invitaciones): no
 * se pinta nada —ni título ni caja—, salvo que «Hoy» le pida albergar LA
 * invitación (`invitar`: cuando ese día no hay tarjeta del tiempo de la
 * sesión). Nunca dos invitaciones en la misma pantalla. Lo sabe «Hoy» sin
 * esperar (`conLocalidad`), así que no pinta un esqueleto que luego se va.
 * Un fallo de Open-Meteo se dice (`TiempoSinCargar`) y no tumba «Hoy».
 */
export function ProximosDias({ conLocalidad, invitar }: { conLocalidad: boolean; invitar: boolean }) {
  if (!conLocalidad) return invitar ? <InvitacionAlTiempo /> : null;
  return (
    <section aria-labelledby="hoy-proximos-dias">
      <CabezaDeSeccion id="hoy-proximos-dias" titulo="Próximos días" />
      <Suspense fallback={<div className={`esqueleto ${styles.esperandoDias}`} aria-hidden />}>
        <ProximosDiasConDatos />
      </Suspense>
    </section>
  );
}

async function ProximosDiasConDatos() {
  const p = await posicionDelTiempo();
  if (!p) return null;

  const hoy = enMadrid(new Date()).fecha;
  const [tiempo, sesiones] = await Promise.all([
    leerLosProximosDias({ lat: p.lat, lon: p.lon }),
    // Solo para resaltar: si falla, `fetchMyAssignments` devuelve [] y lo loguea.
    fetchMyAssignments({ from: hoy, to: sumarDias(hoy, DIAS_DE_PREVISION - 1) }),
  ]);
  if (tiempo.estado === "error") return <TiempoSinCargar />;

  const conSesion = new Set(
    sesiones.filter((s) => s.status === "planned" && llevaTiempo(s)).map((s) => s.scheduled_date),
  );

  return (
    <div className={`vidrio concentrica ${styles.caja}`}>
      <DiasDelTiempo dias={tiempo.dias} hoy={hoy} conSesion={conSesion} />
      <PieDelTiempo sitio={p.sitio} atribucion={ATRIBUCION_OPEN_METEO_ENLACE} />
    </div>
  );
}

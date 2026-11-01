import "server-only";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";

import { getCurrentAthlete } from "@/lib/auth";
import { localidadGuardada } from "@/lib/meteo/localidad";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import type { ResumenDelDia } from "@/lib/meteo/resumen-del-dia";
import { leerLosProximosDias } from "@/lib/meteo/tiempo-del-dia";

import { textoDelSitio } from "@/lib/meteo/tiempo-de-la-sesion";

import { PieDelTiempo } from "./pie-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * EL TIEMPO EN LA SEMANA DEL CALENDARIO (decisión del entrenador, 1-nov-2026):
 * el resumen en TODOS los días de la semana que caen dentro de la previsión
 * (hoy..hoy+6, `dentroDeLaPrevision`), haya sesión o no. Los pasados y los de
 * más allá, nada. Solo con la localidad guardada; sin ella, una pista en la
 * semana en curso y nada en las filas. Un fallo de Open-Meteo no rompe el
 * calendario: se loguea y se dice en el pie.
 *
 * `leerTiempoDeLaSemana` lo llama `app/(app)/calendario/page.tsx` en paralelo
 * con la semana; cada fila pinta lo suyo con `TiempoEnLaFila` y la pantalla, el
 * pie (`PieDelTiempoDeLaSemana`) con la atribución, una vez.
 */
export type TiempoDeLaSemana =
  | { estado: "fuera" }
  | { estado: "sin-localidad" }
  | { estado: "error" }
  | { estado: "ok"; sitio: string; porDia: Readonly<Record<string, ResumenDelDia>> };

export async function leerTiempoDeLaSemana(dias: readonly string[]): Promise<TiempoDeLaSemana> {
  try {
    return await leer(dias);
  } catch (e) {
    unstable_rethrow(e);
    console.error("[meteo.semanaDelCalendario]", e);
    return { estado: "error" };
  }
}

async function leer(dias: readonly string[]): Promise<TiempoDeLaSemana> {
  const hoy = enMadrid(new Date()).fecha;
  const enLaPrevision = dias.filter((d) => dentroDeLaPrevision(d, hoy));
  if (enLaPrevision.length === 0) return { estado: "fuera" };
  const localidad = localidadGuardada(await getCurrentAthlete());
  // La pista para guardarla, solo en la semana en curso: no en cada semana que roce la previsión.
  if (!localidad) return dias.includes(hoy) ? { estado: "sin-localidad" } : { estado: "fuera" };
  const r = await leerLosProximosDias({ lat: localidad.lat, lon: localidad.lon });
  if (r.estado === "error") return { estado: "error" };
  const porDia: Record<string, ResumenDelDia> = {};
  for (const d of r.dias) if (enLaPrevision.includes(d.fecha)) porDia[d.fecha] = d;
  return { estado: "ok", sitio: localidad.nombre, porDia };
}

export function PieDelTiempoDeLaSemana({ t }: { t: TiempoDeLaSemana }) {
  if (t.estado === "fuera") return null;
  if (t.estado === "sin-localidad") {
    return (
      <p className={styles.pieSemana}>
        <Link href="/ajustes/tiempo">Guarda tu localidad para ver el tiempo</Link>
      </p>
    );
  }
  if (t.estado === "error") {
    return (
      <p role="alert" className={styles.pieSemana}>
        No se ha podido cargar el tiempo.
      </p>
    );
  }
  return (
    <PieDelTiempo
      sitio={textoDelSitio(t.sitio)}
      atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
      className={styles.pieSemana}
    />
  );
}

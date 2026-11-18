import "server-only";

import { Suspense } from "react";

import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { posicionDelTiempo } from "@/lib/meteo/posicion-del-tiempo";
import { dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { llevaTiempo, type SesionParaElTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { leerTiempoDelDia } from "@/lib/meteo/tiempo-del-dia";

import { InvitacionAlTiempo } from "./invitacion-al-tiempo";
import { TarjetaDelTiempo } from "./tarjeta-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * EL TIEMPO DE LA SESIÓN — el componente que montan «Hoy» (`app/(app)/page.tsx`)
 * y el detalle del día (`app/(app)/calendario/dia/[date]/page.tsx`). Uno, no
 * dos copias.
 *
 * Una sola tarjeta por DÍA aunque haya dos sesiones al aire libre, y nada (ni
 * un hueco) si no hay ninguna por hacer al aire libre (`llevaTiempo`), si el
 * día ya pasó o si está a más de `DIAS_DE_PREVISION` (`hayTiempoDeLaSesion`,
 * que «Hoy» usa también para saber dónde va la invitación). Lo decide ANTES
 * de suspender, para no pintar un esqueleto que luego desaparece.
 *
 * Con una sesión de bici o carrera al aire libre, la tarjeta enlaza con «Mis
 * rutas» en ese día (`rutas`, 18-nov-2026).
 *
 * La previsión se lee aquí, en el servidor, del sitio que diga
 * `posicionDelTiempo` (la localidad guardada, o donde está si concedió «usar
 * mi ubicación» en este dispositivo). Sin localidad guardada, en su sitio va
 * la invitación (`InvitacionAlTiempo`), una sola por pantalla.
 */
export function hayTiempoDeLaSesion(
  fecha: string,
  sesiones: readonly (SesionParaElTiempo & { status: string })[],
): boolean {
  return (
    dentroDeLaPrevision(fecha, enMadrid(new Date()).fecha) &&
    sesiones.some((s) => s.status === "planned" && llevaTiempo(s))
  );
}

export function TiempoDeLaSesion({
  fecha,
  sesiones,
}: {
  fecha: string;
  sesiones: readonly (SesionParaElTiempo & { status: string })[];
}) {
  if (!hayTiempoDeLaSesion(fecha, sesiones)) return null;
  // Con bici o carrera al aire libre, la tarjeta lleva a «Mis rutas» ese día.
  const conRutas = sesiones.some(
    (s) => s.status === "planned" && (s.discipline_code === "ciclismo" || s.discipline_code === "carrera") && llevaTiempo(s),
  );
  return (
    <Suspense fallback={<div className={`esqueleto ${styles.esperando}`} aria-hidden />}>
      <TiempoConLocalidad fecha={fecha} rutas={conRutas ? `/rutas?dia=${fecha}` : undefined} />
    </Suspense>
  );
}

async function TiempoConLocalidad({ fecha, rutas }: { fecha: string; rutas?: string }) {
  const p = await posicionDelTiempo();
  if (!p) return <InvitacionAlTiempo />;
  const inicial = await leerTiempoDelDia({ fecha, lat: p.lat, lon: p.lon, sitio: p.sitio });
  return <TarjetaDelTiempo key={fecha} inicial={inicial} atribucion={ATRIBUCION_OPEN_METEO_ENLACE} rutas={rutas} />;
}

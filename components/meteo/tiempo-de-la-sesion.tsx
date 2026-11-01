import "server-only";

import { Suspense } from "react";

import { getCurrentAthlete } from "@/lib/auth";
import { localidadGuardada } from "@/lib/meteo/localidad";
import { ATRIBUCION_OPEN_METEO_ENLACE } from "@/lib/meteo/open-meteo";
import { dentroDeLaPrevision, enMadrid } from "@/lib/meteo/prevision-del-dia";
import { llevaTiempo, type SesionParaElTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { leerTiempoDelDia } from "@/lib/meteo/tiempo-del-dia";
import { textoDelSitio, type VistaDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

import { TarjetaDelTiempo } from "./tarjeta-del-tiempo";
import styles from "./tiempo.module.css";

/**
 * EL TIEMPO DE LA SESIÓN — el componente que montan «Hoy» (`app/(app)/page.tsx`)
 * y el detalle del día (`app/(app)/calendario/dia/[date]/page.tsx`). Uno, no
 * dos copias.
 *
 * Una sola tarjeta por DÍA aunque haya dos sesiones al aire libre, y nada (ni
 * un hueco) si no hay ninguna por hacer al aire libre (`llevaTiempo`), si el
 * día ya pasó o si está a más de `DIAS_DE_PREVISION`. Lo decide ANTES de
 * suspender, para no pintar un esqueleto que luego desaparece.
 *
 * Con localidad guardada, la previsión se lee aquí, en el servidor, y la
 * tarjeta llega hecha (sin esperar a JS); el GPS solo entra si el atleta lo
 * pide desde la tarjeta. Sin localidad, la tarjeta ofrece guardarla.
 */
export function TiempoDeLaSesion({
  fecha,
  sesiones,
}: {
  fecha: string;
  sesiones: readonly (SesionParaElTiempo & { status: string })[];
}) {
  if (!dentroDeLaPrevision(fecha, enMadrid(new Date()).fecha)) return null;
  if (!sesiones.some((s) => s.status === "planned" && llevaTiempo(s))) return null;
  return (
    <Suspense fallback={<div className={styles.esperando} aria-hidden />}>
      <TiempoConLocalidad fecha={fecha} />
    </Suspense>
  );
}

async function TiempoConLocalidad({ fecha }: { fecha: string }) {
  // Memoizado (`React.cache`): la página ya lo ha leído.
  const localidad = localidadGuardada(await getCurrentAthlete());
  const inicial: VistaDelTiempo = localidad
    ? await leerTiempoDelDia({ fecha, lat: localidad.lat, lon: localidad.lon, sitio: textoDelSitio(localidad.nombre) })
    : { estado: "sin-localidad" };
  return (
    <TarjetaDelTiempo
      // Por día: al cambiar de día, lo pedido con el GPS no se arrastra al siguiente.
      key={fecha}
      fecha={fecha}
      inicial={inicial}
      guardada={localidad?.nombre ?? null}
      atribucion={ATRIBUCION_OPEN_METEO_ENLACE}
    />
  );
}

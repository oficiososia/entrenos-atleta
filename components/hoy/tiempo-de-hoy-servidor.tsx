import { unstable_rethrow } from "next/navigation";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import { posicionDelTiempo } from "@/lib/meteo/posicion-del-tiempo";
import { llevaTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { leerElTiempoCompleto } from "@/lib/meteo/tiempo-del-dia";
import { tramosDeTransicion } from "@/lib/previsualizacion/previsualizacion";
import { InvitacionAlTiempo } from "@/components/meteo/invitacion-al-tiempo";

import { tiempoDeHoy, type SesionEnLaTira } from "./tiempo-de-hoy";
import { TiempoDeHoyVista, TiempoSinConexion } from "./tiempo-de-hoy-vista";

/**
 * El tiempo de «Hoy», en el servidor: la clave de Open-Meteo y los sitios
 * guardados no salen de aquí. UNA lectura de la previsión (la misma de siete
 * días, en caché media hora: `leerElTiempoCompleto`) y las sesiones de hoy
 * que ya leyó la página, para marcar la tuya sobre las horas.
 *
 *  · Sin sitio guardado ni ubicación: la invitación de siempre.
 *  · Sin red o sin franjas: la última copia del dispositivo con «Sin conexión».
 *  · Las sesiones fallan o tardan: el tiempo sale igual, sin la banda.
 */
export async function TiempoDeHoyServidor({
  fecha,
  sesiones,
}: {
  /** Hoy en Madrid (`YYYY-MM-DD`), para no enseñar una copia de ayer. */
  fecha: string;
  sesiones: Promise<readonly AthleteAssignment[]>;
}) {
  const posicion = await posicionDelTiempo().catch((e: unknown) => {
    unstable_rethrow(e);
    console.error("[Hoy] sitio del tiempo", e);
    return undefined;
  });
  if (posicion === null) return <InvitacionAlTiempo />;
  if (!posicion) return <TiempoSinConexion fecha={fecha} />;

  const [completo, deHoy] = await Promise.all([
    leerElTiempoCompleto({ lat: posicion.lat, lon: posicion.lon }),
    sesiones.catch(() => [] as readonly AthleteAssignment[]),
  ]);
  const dia = completo.estado === "ok" ? completo.completos[0] : null;
  if (!dia || dia.fecha !== fecha) return <TiempoSinConexion fecha={fecha} />;

  const vista = tiempoDeHoy({
    franjas: dia.franjas,
    luz: dia.luz,
    ahora: new Date(),
    lugar: posicion.nombre,
    sesiones: sesionesEnLaTira(deHoy.filter((a) => a.scheduled_date === fecha)),
  });
  if (!vista) return <TiempoSinConexion fecha={fecha} />;
  return <TiempoDeHoyVista vista={vista} fecha={fecha} />;
}

/**
 * Las de hoy que salen a la calle y tienen hora, por hacer. En un encadenado
 * va una sola banda: desde la bici hasta el final de la carrera.
 */
export function sesionesEnLaTira(deHoy: readonly AthleteAssignment[]): SesionEnLaTira[] {
  const fuera = deHoy.filter((a) => a.status === "planned" && a.scheduled_time && a.discipline_code && llevaTiempo(a));
  const tramos = tramosDeTransicion(fuera);
  if (tramos && tramos[0].sesion.scheduled_time) {
    const duracion = tramos.reduce((t, x) => t + (x.sesion.planned?.duration_s ?? 0), 0);
    return [
      {
        hora: tramos[0].sesion.scheduled_time,
        duracionS: duracion > 0 ? duracion : null,
        disciplina: tramos[0].deporte,
        encadenado: true,
      },
    ];
  }
  return fuera.map((a) => ({
    hora: a.scheduled_time!,
    duracionS: a.planned?.duration_s ?? null,
    disciplina: a.discipline_code!,
    encadenado: false,
  }));
}

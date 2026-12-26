import { unstable_rethrow } from "next/navigation";
import { after } from "next/server";

import type { AthleteAssignment } from "@/lib/athlete/queries";
import { antesDe, memoriaDeLentos } from "@/lib/meteo/plazo";
import { posicionDelTiempo } from "@/lib/meteo/posicion-del-tiempo";
import { llevaTiempo } from "@/lib/meteo/sesion-al-aire-libre";
import { leerElTiempoCompleto } from "@/lib/meteo/tiempo-del-dia";
import { tramosDeTransicion } from "@/lib/previsualizacion/previsualizacion";
import { InvitacionAlTiempo } from "@/components/meteo/invitacion-al-tiempo";

import { EsqueletoDelTiempo } from "./esqueletos";
import { tiempoDeHoy, type SesionEnLaTira } from "./tiempo-de-hoy";
import { TiempoDeHoyVista, TiempoSinConexion } from "./tiempo-de-hoy-vista";

/**
 * Lo que «Hoy» espera a Open-Meteo. La respuesta de la página no se cierra
 * hasta que esto contesta, y sin cerrar el navegador sigue «cargando»: medido
 * el 26-dic-2026 con la caché vacía, 5,7 s con el proveedor a 5 s y 10,9 s con
 * el proveedor mudo (su propio plazo, 10 s, que los demás conservan).
 */
export const PRESUPUESTO_DEL_TIEMPO_MS = 2_000;

/**
 * Lo que espera si en los últimos `MEMORIA_DE_LENTO_MS` ya agotó el plazo: lo
 * justo para una copia en caché o un proveedor que se ha recuperado. Un fallo
 * no deja copia, y sin esto cada visita volvía a esperar entera.
 */
export const PRESUPUESTO_TRAS_FALLAR_MS = 300;
const MEMORIA_DE_LENTO_MS = 3 * 60_000;
const lentos = memoriaDeLentos(MEMORIA_DE_LENTO_MS);

/**
 * El tiempo de «Hoy», en el servidor: la clave de Open-Meteo y los sitios
 * guardados no salen de aquí. UNA lectura de la previsión (la misma de siete
 * días, en caché media hora: `leerElTiempoCompleto`) y las sesiones de hoy
 * que ya leyó la página, para marcar la tuya sobre las horas.
 *
 *  · Sin sitio guardado ni ubicación: la invitación de siempre.
 *  · Sin red o sin franjas: la última copia del dispositivo con «Sin conexión».
 *  · Tarda más de `PRESUPUESTO_DEL_TIEMPO_MS`: lo mismo, y la lectura acaba
 *    después de responder (`after`), así que la próxima vez ya está en caché.
 *    Una previsión caducada no pasa por aquí: Next la da al momento y la
 *    renueva por detrás.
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
  if (!posicion) return <SinTiempo fecha={fecha} />;

  const sitio = `${posicion.lat},${posicion.lon}`;
  const lectura = leerElTiempoCompleto({ lat: posicion.lat, lon: posicion.lon });
  const [completo, deHoy] = await Promise.all([
    antesDe(lectura, lentos.es(sitio) ? PRESUPUESTO_TRAS_FALLAR_MS : PRESUPUESTO_DEL_TIEMPO_MS),
    sesiones.catch(() => [] as readonly AthleteAssignment[]),
  ]);
  if (completo?.estado === "ok") lentos.olvidar(sitio);
  if (!completo) {
    lentos.apuntar(sitio);
    // Acaba después de responder: si llega, la próxima visita la tiene en caché.
    after(async () => {
      if ((await lectura).estado === "ok") lentos.olvidar(sitio);
    });
  }
  const dia = completo?.estado === "ok" ? completo.completos[0] : null;
  if (!dia || dia.fecha !== fecha) return <SinTiempo fecha={fecha} />;

  const vista = tiempoDeHoy({
    franjas: dia.franjas,
    luz: dia.luz,
    ahora: new Date(),
    lugar: posicion.nombre,
    sesiones: sesionesEnLaTira(deHoy.filter((a) => a.scheduled_date === fecha)),
  });
  if (!vista) return <SinTiempo fecha={fecha} />;
  return <TiempoDeHoyVista vista={vista} fecha={fecha} />;
}

/** La última copia del dispositivo o el aviso, en el mismo hueco que el esqueleto: al rendirse, nada salta. */
function SinTiempo({ fecha }: { fecha: string }) {
  return <TiempoSinConexion fecha={fecha} hueco={<EsqueletoDelTiempo soloHueco />} />;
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

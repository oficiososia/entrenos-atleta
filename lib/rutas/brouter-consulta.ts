import "server-only";

import type { RespuestaBrouter } from "./bucles";

/**
 * La llamada a BRouter, en un solo sitio: la usan los bucles
 * (`acciones-rutas.ts`) y las rutas a puertos (`acciones-puertos.ts`).
 *
 * Se usa la instancia pública de brouter.de: es gratis, no pide clave y su
 * código es MIT. Para producción de verdad hay que autoalojarla —8 GB y 8
 * núcleos dan más de 100.000 peticiones al día—, igual que pasa con Overpass:
 * una instancia pública no es sitio donde apoyar un producto. Medido el
 * 26-oct-2026: tras ~20 rutas largas seguidas desde la misma IP responde
 * «Please, retry later!», y con varias a la vez mata alguna con su vigilante.
 */

const TIMEOUT_MS = 25_000;

/**
 * `sinCache`: para REINTENTAR. BRouter devuelve algunos fallos con 200 («operation killed by
 * thread-priority-watchdog»), y la caché de Next guarda ese 200 como cualquier otro: el reintento tiene que ir a
 * BRouter, no a la copia del fallo.
 */
export async function consultarBrouter(url: string, opciones: { sinCache?: boolean } = {}): Promise<RespuestaBrouter> {
  const respuesta = await fetch(url, {
    headers: {
      // Misma cortesía que con Overpass: identificar la aplicación ante un
      // servicio público y gratuito que no es nuestro.
      "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    // El callejero no cambia de un día para otro y la ruta de una casilla se
    // puede reutilizar: una semana de caché quita casi toda la carga. Un bucle
    // de 200 km con su tabla de vías son ~800 KB, dentro del tope de 2 MB de
    // la caché de Next.
    ...(opciones.sinCache ? { cache: "no-store" as const } : { next: { revalidate: 604_800 } }),
  });

  // BRouter devuelve sus errores como TEXTO («target island detected…»,
  // «operation killed by thread-priority-watchdog…»), a veces con 200: lo que
  // no se lee como JSON es un fallo de esa ruta, no de la búsqueda.
  if (!respuesta.ok) throw new Error(`brouter ${respuesta.status}`);
  const texto = await respuesta.text();
  try {
    return JSON.parse(texto) as RespuestaBrouter;
  } catch {
    throw new Error(`brouter: ${texto.slice(0, 80)}`);
  }
}

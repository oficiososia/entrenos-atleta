/**
 * EL cliente de Overpass de la app: los servidores, en orden, y los reintentos.
 *
 * Vive suelto (como `geo.ts`) porque lo usan dos dominios —instalaciones
 * (`lib/instalaciones/overpass.ts`, en vivo delante del atleta) y tramos
 * (`lib/rutas/osm/consulta.ts`, en segundo plano)— y hasta el 26-oct-2026 cada
 * uno tenía el suyo: instalaciones con un único servidor y tramos con otra
 * lista. Ese día los dos se cayeron a la vez, porque la instancia pública
 * oficial estaba caída.
 *
 * El ORDEN es lo que importa, y está medido el 26-oct-2026 en Madrid:
 *  · `overpass.openstreetmap.fr`: 25 piscinas en 2,7 s, red de calles de 3 km
 *    (11 MB) en 1,9 s. Sus datos son de agosto: para calles y piscinas sobra.
 *  · `overpass-api.de` (la oficial): 42 s la red de calles por la mañana; 502
 *    por la tarde.
 *  · `private.coffee` y `kumi.systems`: colgados hasta el tope, o 504.
 *
 * Cada intento tiene su tope y todos juntos un presupuesto: delante del atleta
 * se pide poco y en segundo plano mucho. Lo que no sale en el presupuesto es un
 * error con su motivo, nunca una lista vacía.
 */

const ESPEJOS = [
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/**
 * OBLIGATORIO. La política de uso de OSM exige un User-Agent que identifique a
 * la aplicación, y `fetch` en el servidor no manda uno útil: sin él, Overpass
 * responde 406 (costó una vuelta de depuración en las dos pantallas).
 */
const AGENTE = "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)";

export type ResultadoOverpass<T> =
  | { estado: "ok"; datos: T }
  | { estado: "error"; motivo: string };

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function consultarOverpass<T>(
  consulta: string,
  {
    presupuestoMs,
    intentoMs,
    revalidateS,
    pausaMs = 1_000,
  }: {
    /** Lo que se puede tardar en total, entre todos los intentos. */
    presupuestoMs: number;
    /** El tope de cada intento: lo que se le aguanta a un servidor colgado. */
    intentoMs: number;
    /** Caché de Next sobre la URL (GET). Sin ella, cada consulta va a la red. */
    revalidateS?: number;
    pausaMs?: number;
  },
): Promise<ResultadoOverpass<T>> {
  const limite = Date.now() + presupuestoMs;
  let motivo = "No se ha podido contactar con el servicio de mapas.";

  while (Date.now() < limite) {
    for (const espejo of ESPEJOS) {
      const queda = limite - Date.now();
      if (queda < 1_500) break;
      try {
        const r = await fetch(`${espejo}?data=${encodeURIComponent(consulta)}`, {
          headers: { "User-Agent": AGENTE },
          signal: AbortSignal.timeout(Math.min(intentoMs, queda)),
          ...(revalidateS ? { next: { revalidate: revalidateS } } : { cache: "no-store" as const }),
        });
        if (r.ok) return { estado: "ok", datos: (await r.json()) as T };
        motivo =
          r.status === 429 || r.status === 502 || r.status === 504
            ? "El servicio de mapas está saturado ahora mismo. Prueba en un minuto."
            : `El servicio de mapas ha respondido ${r.status}.`;
      } catch (error) {
        motivo =
          error instanceof Error && error.name === "TimeoutError"
            ? "El servicio de mapas ha tardado demasiado en responder."
            : error instanceof SyntaxError
              ? "El servicio de mapas ha devuelto algo ilegible."
              : "No se ha podido contactar con el servicio de mapas.";
      }
      await esperar(pausaMs);
    }
  }

  return { estado: "error", motivo };
}

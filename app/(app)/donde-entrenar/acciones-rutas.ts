"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { obtenerCondicionEn } from "@/lib/meteo/open-meteo";
import { BUCLE_MAX_M, BUCLE_MIN_M, buscarBucles, PERFIL, type Bucle } from "@/lib/rutas/bucles";
import type { VientoEnRuta } from "@/lib/rutas/viento";

/**
 * Genera bucles con BRouter. La ubicación viaja en el cuerpo de la action y no
 * se persiste; a BRouter le llegan los vértices del triángulo, que ya son un
 * derivado y no el portal de casa.
 *
 * Se usa la instancia pública de brouter.de: es gratis, no pide clave y su
 * código es MIT. Para producción de verdad hay que autoalojarla —8 GB y 8
 * núcleos dan más de 100.000 peticiones al día—, igual que pasa con Overpass:
 * una instancia pública no es sitio donde apoyar un producto.
 */
const Entrada = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  // De 1 km a 60 km: por debajo no es una ruta y por encima el motor tarda más
  // de lo que nadie espera delante de una pantalla. Lo más largo se pide en
  // vueltas (`vueltasPara`).
  objetivoM: z.number().int().min(BUCLE_MIN_M).max(BUCLE_MAX_M),
  tipo: z.enum(["running", "riding"]),
});

const TIMEOUT_MS = 25_000;

/**
 * `ResultadoBucles` (en `lib/rutas/bucles.ts`, que no es de este agente) no
 * lleva viento — solo bucles. Aquí se envuelve para que la pantalla también
 * reciba el viento que se usó para ordenarlos, sin tocar aquel tipo.
 *
 * `viento: null` cubre TRES casos a la vez, y a la pantalla no le hace falta
 * distinguirlos: no se pidió condición (fuera del alcance del pronóstico),
 * la petición falló, o el proveedor no tenía dato para esta hora exacta. En
 * los tres, `ordenarBucles` ya recibió `viento: undefined` y ordenó igual que
 * siempre — ver `obtenerVientoActual`.
 */
export type ResultadoBusquedaRutas =
  | { estado: "ok"; bucles: Bucle[]; viento: VientoEnRuta | null }
  | { estado: "error"; motivo: string };

/**
 * Pide el viento actual en el punto de salida, para que `buscarBucles` pueda
 * usarlo como desempate (ver `ordenarBucles` en `lib/rutas/bucles.ts`).
 *
 * REGLA DURA: esto nunca puede tumbar la búsqueda de rutas, que es la función
 * principal de esta pantalla. Cualquier fallo —red, forma de la respuesta,
 * fuera del alcance del pronóstico gratuito— se loguea con `console.warn` y
 * se resuelve a `undefined`; quien llama entonces sigue exactamente con el
 * comportamiento de siempre (mismo patrón que `proposeThresholdsToCoach` en
 * `entrenos-online/app/(app)/zonas/actions.ts`: el guardado/búsqueda
 * principal no puede depender de un servicio de terceros que no es el core).
 */
async function obtenerVientoActual(lat: number, lon: number): Promise<VientoEnRuta | undefined> {
  try {
    const resultado = await obtenerCondicionEn(lat, lon, new Date().toISOString());

    if (!resultado.ok) {
      console.warn(
        "[tramos.buscarRutasCerca] no se pudo obtener el viento (la búsqueda de rutas sigue igual):",
        resultado.error,
      );
      return undefined;
    }

    // `condicion: null` es "la petición funcionó pero no hay dato para esta
    // hora" (ver la nota grande en obtenerCondicionEn) — no es un fallo, pero
    // tampoco hay con qué desempatar.
    if (resultado.condicion === null) return undefined;

    return {
      velocidadKmh: resultado.condicion.vientoKmh,
      direccionGrados: resultado.condicion.vientoDirGrados,
    };
  } catch (e) {
    console.warn(
      "[tramos.buscarRutasCerca] excepción inesperada pidiendo el viento (la búsqueda de rutas sigue igual):",
      e,
    );
    return undefined;
  }
}

export async function buscarRutasCerca(entrada: unknown): Promise<ResultadoBusquedaRutas> {
  await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }

  const { lat, lon, objetivoM, tipo } = parseada.data;

  const viento = await obtenerVientoActual(lat, lon);

  const resultado = await buscarBucles({
    origen: { lat, lon },
    objetivoM,
    perfil: PERFIL[tipo],
    consultar: async (url) => {
      const respuesta = await fetch(url, {
        headers: {
          // Misma cortesía que con Overpass: identificar la aplicación ante un
          // servicio público y gratuito que no es nuestro.
          "User-Agent": "entrenos-atleta/0.1 (app de entrenamiento; contacto vía github)",
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        // El callejero no cambia de un día para otro y la ruta de una casilla
        // se puede reutilizar: una semana de caché quita casi toda la carga.
        next: { revalidate: 604_800 },
      });

      if (!respuesta.ok) throw new Error(`brouter ${respuesta.status}`);
      return respuesta.json();
    },
    viento,
  });

  if (resultado.estado === "error") return resultado;
  return { estado: "ok", bucles: resultado.bucles, viento: viento ?? null };
}

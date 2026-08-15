"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { buscarBucles, PERFIL, type ResultadoBucles } from "@/lib/rutas/bucles";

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
  // de lo que nadie espera delante de una pantalla.
  objetivoM: z.number().int().min(1_000).max(60_000),
  tipo: z.enum(["running", "riding"]),
});

const TIMEOUT_MS = 25_000;

export async function buscarRutasCerca(entrada: unknown): Promise<ResultadoBucles> {
  await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La búsqueda recibida no es válida." };
  }

  const { lat, lon, objetivoM, tipo } = parseada.data;

  return buscarBucles({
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
  });
}

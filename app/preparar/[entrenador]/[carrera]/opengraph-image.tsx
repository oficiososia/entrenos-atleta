import { respuestaDelEnlace, TAMANO_DEL_ENLACE } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { leerDatosParaCompartir } from "@/lib/preparacion-carrera/compartir/datos";

/**
 * LA VISTA PREVIA DEL ENLACE de `/preparar/<entrenador>/<carrera>` (Open
 * Graph, 1200 × 630): la que sale al pegarlo en WhatsApp o en Instagram. Next
 * la añade sola a los metadatos de la página (`og:image`). Apagado, dirección o
 * carrera desconocidas → 404 de verdad (una ruta, no una página: aquí sí se puede).
 */

export const alt = "Pide tu plan de carrera";
export const size = TAMANO_DEL_ENLACE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ entrenador: string; carrera: string }> }) {
  const { entrenador, carrera } = await params;
  return respuestaDelEnlace(await leerDatosParaCompartir(entrenador, carrera));
}

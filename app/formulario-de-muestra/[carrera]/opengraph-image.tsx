import { respuestaDelEnlace, TAMANO_DEL_ENLACE } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { datosDeMuestraParaCompartir } from "@/lib/preparacion-carrera/compartir/muestra";

/**
 * La vista previa del enlace de la MUESTRA (`/formulario-de-muestra/<clave>`):
 * la misma que la de `/preparar/<entrenador>/<clave>`, con el entrenador
 * inventado, para mirarla en local sin la base. Muestra apagada → 404.
 */

export const alt = "Pide tu plan de carrera";
export const size = TAMANO_DEL_ENLACE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ carrera: string }> }) {
  const { carrera } = await params;
  return respuestaDelEnlace(await datosDeMuestraParaCompartir(carrera));
}

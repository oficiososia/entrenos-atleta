import { respuestaDeLaHistoria } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { leerDatosParaCompartir } from "@/lib/preparacion-carrera/compartir/datos";

/**
 * `/preparar/<entrenador>/<carrera>/historia.png` — LA IMAGEN DE LA HISTORIA
 * (1080 × 1920) para que el entrenador la suba a Instagram y ponga encima el
 * sticker del enlace al formulario, en la zona libre marcada. Apagado,
 * dirección o carrera desconocidas → 404 de verdad, como la página.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ entrenador: string; carrera: string }> }) {
  const { entrenador, carrera } = await ctx.params;
  return respuestaDeLaHistoria(await leerDatosParaCompartir(entrenador, carrera));
}

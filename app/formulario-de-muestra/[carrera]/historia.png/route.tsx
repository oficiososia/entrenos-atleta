import { respuestaDeLaHistoria } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { datosDeMuestraParaCompartir } from "@/lib/preparacion-carrera/compartir/muestra";

/**
 * `/formulario-de-muestra/<clave>/historia.png` — la imagen de la historia de
 * la MUESTRA, la misma que la de `/preparar/<entrenador>/<clave>/historia.png`
 * con el entrenador inventado, para mirarla en local. Muestra apagada → 404.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ carrera: string }> }) {
  const { carrera } = await ctx.params;
  return respuestaDeLaHistoria(await datosDeMuestraParaCompartir(carrera));
}

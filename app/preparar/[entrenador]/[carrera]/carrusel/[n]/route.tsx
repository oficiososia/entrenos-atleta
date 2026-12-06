import { ASPECTO_DEL_MAPA, respuestaDelCarrusel } from "@/components/preparacion-carrera/carrusel";
import { imagenNoEncontrada } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { leerDatosDelCarrusel } from "@/lib/preparacion-carrera/compartir/carrusel-datos";
import { diapositivaDe } from "@/lib/preparacion-carrera/compartir/textos-del-carrusel";

/**
 * `/preparar/<entrenador>/<carrera>/carrusel/<n>.png` (n = 1…4) — EL CARRUSEL
 * DE INSTAGRAM (1080 × 1350, 4:5) para el post del entrenador, con los datos de
 * su guía publicada. La misma puerta que la historia (el proxy,
 * `interruptor.ts`, y otra vez aquí): apagado, dirección o carrera
 * desconocidas, u otro `n` → 404 de verdad. Todo en
 * `components/preparacion-carrera/carrusel.tsx`.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ entrenador: string; carrera: string; n: string }> }) {
  const { entrenador, carrera, n } = await ctx.params;
  const diapositiva = diapositivaDe(n);
  if (!diapositiva) return imagenNoEncontrada();
  return respuestaDelCarrusel(await leerDatosDelCarrusel(entrenador, carrera, ASPECTO_DEL_MAPA, diapositiva <= 2), diapositiva);
}

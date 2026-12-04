import { respuestaDeLaImagenDelDia } from "@/components/preparacion-carrera/imagen-del-dia";
import { imagenNoEncontrada } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { esModoDelFondo, PANTALLAS } from "@/lib/preparacion-carrera/exportar/fondo";
import { hayAlgoQueLlevar, planParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

/**
 * GET `/preparar/mis-datos/<ficha>/dia.png?modo=ficha|bloqueo&w=…&h=…` — LAS IMÁGENES DEL
 * DÍA DE LA CARRERA del enlace personal (mejoras del 4-dic, «Si yo fuera corredor» 1 y 2):
 * la FICHA DEL DÍA (`modo=ficha`, la de por defecto) y el FONDO DE PANTALLA (`modo=bloqueo`),
 * en PNG del tamaño de SU pantalla (`w` y `h` en px reales; fuera de lo razonable,
 * `tamanoDelFondo` lo ajusta). Solo con el plan ENTREGADO (lo que la base da a esta ficha);
 * si no, 404, como la página. Personal: sin caché compartida y sin indexar. Lo pinta
 * `imagen-del-dia.tsx`; lo enlaza «Para llevar» (`para-llevar.tsx`).
 */
export async function GET(req: Request, { params }: { params: Promise<{ ficha: string }> }): Promise<Response> {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const t = await verLoQueTenemos(await createClient(), c.secreto, ficha);
  if (!t || t.estado !== "listo" || !t.informe?.cifras?.plan) return imagenNoEncontrada();
  const plan = planParaLlevar(t.informe);
  if (!hayAlgoQueLlevar(plan)) return imagenNoEncontrada();
  const q = new URL(req.url).searchParams;
  const modo = esModoDelFondo(q.get("modo")) ? (q.get("modo") as "ficha" | "bloqueo") : "ficha";
  const ancho = Number(q.get("w")) || PANTALLAS[0].ancho;
  const alto = Number(q.get("h")) || PANTALLAS[0].alto;
  return respuestaDeLaImagenDelDia(plan, modo, { ancho, alto });
}

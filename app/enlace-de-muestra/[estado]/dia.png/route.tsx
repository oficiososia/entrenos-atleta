import { connection } from "next/server";

import { respuestaDeLaImagenDelDia } from "@/components/preparacion-carrera/imagen-del-dia";
import { imagenNoEncontrada } from "@/components/preparacion-carrera/imagenes-para-compartir";
import { esModoDelFondo, PANTALLAS } from "@/lib/preparacion-carrera/exportar/fondo";
import { hayAlgoQueLlevar, planParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { formularioDeMuestra } from "@/lib/preparacion-carrera/formulario-de-muestra";
import { esEstadoDeMuestra, peticionDeMuestra } from "@/lib/preparacion-carrera/peticion-de-muestra";

/**
 * `/enlace-de-muestra/<estado>/dia.png` — las imágenes del día del ENLACE DE MUESTRA (la
 * ficha y el fondo, como `/preparar/mis-datos/<ficha>/dia.png`), para mirarlas en local sin
 * la base. Solo con `PREPARAR_DE_MUESTRA=1` (`formularioDeMuestra`); si no, 404.
 */
export async function GET(req: Request, { params }: { params: Promise<{ estado: string }> }): Promise<Response> {
  await connection();
  if (!formularioDeMuestra()) return imagenNoEncontrada();
  const { estado } = await params;
  if (!esEstadoDeMuestra(estado)) return imagenNoEncontrada();
  const t = peticionDeMuestra(estado);
  const plan = t.informe ? planParaLlevar(t.informe) : null;
  if (!hayAlgoQueLlevar(plan)) return imagenNoEncontrada();
  const q = new URL(req.url).searchParams;
  const modo = esModoDelFondo(q.get("modo")) ? (q.get("modo") as "ficha" | "bloqueo") : "ficha";
  return respuestaDeLaImagenDelDia(plan, modo, { ancho: Number(q.get("w")) || PANTALLAS[0].ancho, alto: Number(q.get("h")) || PANTALLAS[0].alto });
}

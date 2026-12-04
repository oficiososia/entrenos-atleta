/**
 * Los datos para compartir de la MUESTRA (`/formulario-de-muestra/<clave>`):
 * la carrera de verdad del catálogo (lectura pública) con el entrenador
 * inventado de `formulario-de-muestra.ts`. Solo con la muestra encendida
 * (`PREPARAR_DE_MUESTRA=1`, nunca en la producción de Vercel); si no, null → 404.
 */
import "server-only";

import { connection } from "next/server";

import { todayIso } from "@/lib/athlete/agenda";
import { createClient } from "@/lib/supabase/server";

import { leerEntradaPorClave } from "../catalogo-queries";
import { formularioDeMuestra } from "../formulario-de-muestra";
import { FORMA_DE_LA_CLAVE } from "../modelo";
import { datosDeLaEntrada, type DatosParaCompartir } from "./datos";

export async function datosDeMuestraParaCompartir(carrera: string): Promise<DatosParaCompartir | null> {
  await connection();
  const muestra = formularioDeMuestra();
  if (!muestra || !FORMA_DE_LA_CLAVE.test(carrera)) return null;
  const e = await leerEntradaPorClave(await createClient(), carrera, todayIso());
  return e.ok && e.datos ? datosDeLaEntrada(e.datos, muestra.responsable) : null;
}

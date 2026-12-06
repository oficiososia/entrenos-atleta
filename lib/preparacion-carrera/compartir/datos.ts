/**
 * LOS DATOS DE UN ENLACE COMPARTIDO del formulario público
 * (`/preparar/<entrenador>/<carrera>`): la carrera del catálogo y el nombre del
 * entrenador, con LAS MISMAS lecturas que la página (`formularioEncendido`, la
 * 50, y `leerEntradaPorClave`), sin consultas nuevas. Apagado, dirección o
 * carrera desconocidas, o una forma que no vale → null, y quien llama da un
 * 404 (la vista previa, `opengraph-image.tsx`; la imagen de la historia,
 * `historia.png/route.tsx`; los metadatos del `layout.tsx` de esa carpeta).
 * No escribe nada.
 */
import "server-only";

import { connection } from "next/server";

import { todayIso } from "@/lib/athlete/agenda";
import { createClient } from "@/lib/supabase/server";

import { leerEntradaPorClave, type ClienteDelCatalogo } from "../catalogo-queries";
import { fotosDeLaCarrera } from "../fotos-de-la-guia";
import { FORMA_DE_LA_CLAVE, FORMA_DEL_ENTRENADOR, type EntradaDelCatalogo } from "../modelo";
import { configuracionPublica, formularioEncendido } from "../pagina-publica";
import type { RpcDelFormulario } from "../solicitud-publica";
import { creditoDeLaFoto, type DatosParaCompartir } from "./textos";

export type { DatosParaCompartir };

/** De la fila del catálogo y el nombre del entrenador, lo que pintan la vista previa y la historia. Puro. */
export function datosDeLaEntrada(e: EntradaDelCatalogo, entrenador: string): DatosParaCompartir {
  const foto = fotosDeLaCarrera(e.clave).portada;
  return {
    clave: e.clave,
    carrera: e.nombre,
    distancia: e.distancia_oficial,
    fecha: e.fecha,
    ciudad: e.ciudad,
    entrenador,
    foto: foto ? { src: foto.src, credito: creditoDeLaFoto(foto) } : null,
  };
}

/** Con el cliente y el secreto dados (los tests): null si el formulario está apagado o la carrera no está. */
export async function datosParaCompartir(
  cliente: RpcDelFormulario & ClienteDelCatalogo,
  secreto: string,
  entrenador: string,
  carrera: string,
  hoy: string,
): Promise<DatosParaCompartir | null> {
  if (!FORMA_DEL_ENTRENADOR.test(entrenador) || !FORMA_DE_LA_CLAVE.test(carrera)) return null;
  const [f, e] = await Promise.all([formularioEncendido(cliente, secreto, entrenador), leerEntradaPorClave(cliente, carrera, hoy)]);
  if (!f || !e.ok || !e.datos) return null;
  return datosDeLaEntrada(e.datos, f.nombre);
}

/** En la petición: sin el secreto de la base (o con todo lo de arriba), null. Se lee en CADA petición. */
export async function leerDatosParaCompartir(entrenador: string, carrera: string): Promise<DatosParaCompartir | null> {
  await connection();
  const c = configuracionPublica();
  if (!c) return null;
  return datosParaCompartir(await createClient(), c.secreto, entrenador, carrera, todayIso());
}

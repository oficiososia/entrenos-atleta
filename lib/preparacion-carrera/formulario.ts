/**
 * LAS PREGUNTAS DEL INFORME, del formulario a `RespuestasDelFormulario`: el
 * mismo para el atleta de Nexo y para la página pública. Puro.
 *
 * Solo lo que pide el modelo (`VALORES_DE_RESPUESTA`, `LIMITES_NUMERICOS_DE_RESPUESTA`):
 * objetivo, experiencia, hidratos que ya toma en entrenos, tiempo objetivo y
 * una marca reciente para el rango de Riegel. NADA de peso ni salud. Los
 * tiempos llegan en horas, minutos y segundos y se guardan en minutos (el
 * objetivo) y en segundos (la marca). Lo llaman las dos acciones.
 *
 * LO QUE VA A TOMAR EN CARRERA (NUTRICION-TOMAS.md §1.3 y §4): la lista de
 * productos llega en UN campo oculto con su JSON (`CAMPO_PRODUCTOS`, lo
 * escribe `elegir-productos.tsx`) y se valida con `validarProductosElegidos`,
 * la MISMA regla que la base; la cafeína, en dos tramos (`cafeina_quiere`,
 * `cafeina_probada`; la segunda solo cuenta con la primera en «sí»).
 */

import { LIMITES_NUMERICOS_DE_RESPUESTA, validarRespuestas, VALORES_DE_RESPUESTA, type RespuestasDelFormulario } from "./modelo";
import { validarProductosElegidos } from "./productos";

export const ETIQUETAS = {
  objetivo: { terminar: "Terminar", mejorar: "Mejorar mi marca", competir: "Competir" },
  experiencia: { primera_vez: "Primera vez en esta distancia", repite: "Ya la he hecho" },
  hidratos_entreno_g_h: { nunca: "Nada", hasta_30: "Hasta 30 g/h", "30_a_60": "30–60 g/h", mas_de_60: "Más de 60 g/h" },
  marca_distancia: { "5k": "5 km", "10k": "10 km", media: "Media maratón", maraton: "Maratón" },
  cafeina_quiere: { si: "Sí", no: "No" },
  cafeina_probada: { si: "Sí", no: "No" },
} as const;

/** El campo oculto con la lista de productos (JSON de `ProductoElegido[]`). */
export const CAMPO_PRODUCTOS = "productos";

/**
 * Los dos campos ocultos de la barrera contra bots de la página pública (los
 * pinta el formulario y los mira `anti-bots.ts` en el servidor): el CAMPO
 * TRAMPA, invisible para personas, y la HORA DE APERTURA firmada por el servidor.
 */
export const CAMPO_TRAMPA = "sitio_web";
export const CAMPO_TIEMPO = "abierto_en";

type Lector = { get(nombre: string): FormDataEntryValue | null };

const entero = (v: FormDataEntryValue | null): number | null => {
  if (v === null) return null;
  const t = String(v).trim();
  if (t === "") return null;
  return /^\d{1,4}$/.test(t) ? Number(t) : NaN;
};

const deLista = (v: FormDataEntryValue | null, lista: readonly string[]) => {
  const t = v === null ? "" : String(v);
  return lista.includes(t) ? t : null;
};

export interface LecturaDelFormulario {
  respuestas: RespuestasDelFormulario | null;
  errores: Partial<Record<"tiempo_objetivo" | "marca" | "productos", string>>;
}

/** El JSON del campo oculto → la lista validada; `null` si no vale (la base la rechazaría). Vacío o ausente: `[]`. */
export function productosDelCampo(v: FormDataEntryValue | null): ReturnType<typeof validarProductosElegidos> {
  const t = v === null ? "" : String(v).trim();
  if (t === "") return [];
  try {
    return validarProductosElegidos(JSON.parse(t));
  } catch {
    return null;
  }
}

export function respuestasDelFormulario(f: Lector): LecturaDelFormulario {
  const errores: LecturaDelFormulario["errores"] = {};
  const r: Record<string, unknown> = {};
  for (const k of ["objetivo", "experiencia", "hidratos_entreno_g_h", "marca_distancia", "cafeina_quiere", "cafeina_probada"] as const) {
    const v = deLista(f.get(k), VALORES_DE_RESPUESTA[k]);
    if (v) r[k] = v;
  }
  // «¿Ya la has probado?» solo se pregunta (y solo cuenta) con «Cafeína en carrera: sí».
  if (r.cafeina_quiere !== "si") delete r.cafeina_probada;

  const productos = productosDelCampo(f.get(CAMPO_PRODUCTOS));
  if (productos === null) errores.productos = "Revisa los productos: alguno no vale.";
  else if (productos.length > 0) r.productos = productos;

  const oh = entero(f.get("objetivo_h"));
  const om = entero(f.get("objetivo_min"));
  if (oh !== null || om !== null) {
    const total = (oh ?? 0) * 60 + (om ?? 0);
    const [min, max] = LIMITES_NUMERICOS_DE_RESPUESTA.tiempo_objetivo_min;
    if (!Number.isFinite(total) || (om ?? 0) > 59 || total < min || total > max) errores.tiempo_objetivo = "Pon un tiempo entre 10 minutos y 50 horas.";
    else r.tiempo_objetivo_min = total;
  }

  const mh = entero(f.get("marca_h"));
  const mm = entero(f.get("marca_min"));
  const ms = entero(f.get("marca_seg"));
  if (mh !== null || mm !== null || ms !== null) {
    const total = (mh ?? 0) * 3600 + (mm ?? 0) * 60 + (ms ?? 0);
    const [min, max] = LIMITES_NUMERICOS_DE_RESPUESTA.marca_s;
    if (!Number.isFinite(total) || (mm ?? 0) > 59 || (ms ?? 0) > 59 || total < min || total > max) errores.marca = "Pon un tiempo de marca entre 10 minutos y 10 horas.";
    else if (!r.marca_distancia) errores.marca = "Elige la distancia de tu marca.";
    else r.marca_s = total;
  } else {
    delete r.marca_distancia;
  }

  if (Object.keys(errores).length > 0) return { respuestas: null, errores };
  return { respuestas: validarRespuestas(r), errores };
}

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
import { validarHotel } from "./hotel/respuesta";
import { validarProductosElegidos } from "./productos";

export const ETIQUETAS = {
  objetivo: { terminar: "Terminar", mejorar: "Mejorar mi marca", competir: "Competir" },
  experiencia: { primera_vez: "Primera vez en esta distancia", repite: "Ya la he hecho" },
  // (4-dic) En geles, que es lo que cuenta un popular: un gel lleva unos 20-30 g de hidratos. La cifra, debajo (`CIFRA_DE_HIDRATOS_ENTRENO`).
  hidratos_entreno_g_h: { nunca: "Nada", hasta_30: "Hasta 1 gel por hora", "30_a_60": "1–2 geles por hora", mas_de_60: "Más de 2 geles por hora" },
  marca_distancia: { "5k": "5 km", "10k": "10 km", media: "Media maratón", maraton: "Maratón" },
  cafeina_quiere: { si: "Sí", no: "No" },
  cafeina_probada: { si: "Sí", no: "No" },
} as const;

/**
 * La cifra de cada tramo de hidratos en entreno, en pequeño debajo de su etiqueta en geles
 * (formulario y «Tus datos»). Las claves y los tramos de la base no cambian: es lo que mide R2.
 */
export const CIFRA_DE_HIDRATOS_ENTRENO: Partial<Record<keyof typeof ETIQUETAS.hidratos_entreno_g_h, string>> = {
  hasta_30: "hasta 30 gramos de hidratos por hora",
  "30_a_60": "30–60 gramos de hidratos por hora",
  mas_de_60: "más de 60 gramos de hidratos por hora",
};

/** El campo oculto con la lista de productos (JSON de `ProductoElegido[]`). */
export const CAMPO_PRODUCTOS = "productos";

/**
 * «MI HOTEL» EN EL FORMULARIO PÚBLICO (nota del dueño del 30-nov; INTERACTIVO desde
 * el 1-dic): la persona pulsa «Buscar» con el nombre o la calle de su alojamiento
 * (`hotel-del-formulario-publico.tsx` → `buscarHotelPublico`, que pregunta a
 * Nominatim DESDE NUESTRO SERVIDOR y devuelve hasta cinco sitios con el punto ya
 * redondeado), toca el suyo y lo ajusta en el mapa de la carrera. O pega un punto o
 * un enlace de un mapa, que se lee en el navegador sin preguntar a nadie.
 * AL ENVIAR viaja SOLO el punto redondeado (`CAMPO_HOTEL`, «lat,lon»): el texto
 * escrito no tiene `name`, no sale nunca con la petición y el servidor ya no busca
 * nada al pedir (`pedir-publico.ts`). No lo lee `respuestasDelFormulario`: lo lee
 * `pedir-publico.ts`, y solo con el interruptor encendido.
 *
 * ENCENDIDO (1-dic-2026, decisión del dueño), con lo legal cerrado sin abogado
 * en `entrenos-online/docs/legal/preparar-carrera/VALIDACION-DATOS.md` §13
 * (la búsqueda ANTES de la casilla final, §13.8): REGISTRO §2.1 tiene la fila
 * «Dónde duerme la noche antes» y CHECKLIST A-01/A-10 la excepción a «ningún
 * texto libre» (el texto no se guarda ni va a la IA); la primera capa (TEXTOS
 * §1.1, `formulario-publico.tsx`) lo nombra en «Para qué» y «Quién más los
 * trata» (Nominatim, de la Fundación OpenStreetMap, Reino Unido) y la línea
 * junto a «Buscar» lo avisa en el momento; la política de Nexo,
 * `privacidad-2026-12-01.1` (§6 y §14). La migración 46 (`private.hotel_valido`)
 * ya está en la base (comprobado el 1-dic). La página lo pinta plegado y opcional.
 */
export const HOTEL_EN_EL_FORMULARIO_PUBLICO = true;

/** El campo OCULTO de «mi hotel»: el punto ya redondeado, «lat,lon». Nunca un texto. */
export const CAMPO_HOTEL = "hotel_punto";

/** (52, 55) El campo oculto con la primera capa que se le enseñó: «si» = la de «Generar y entregar al recibir» (TEXTOS §1.1); «retraso» = la misma con la entrega a su hora (55). */
export const CAMPO_ENTREGA_AUTOMATICA = "entrega_automatica";

/**
 * El error de «Buscar» mi hotel en la página pública (la barrera, sin IP, el proveedor
 * o un fallo de la llamada): habla de BUSCAR, no de enviar la petición (el de enviar,
 * `errorDeEnvio` de `pedir-publico.ts`, no cambia). Aquí y no en el servidor: lo
 * usan la acción (`buscar-hotel-publico.ts`) y el botón (`hotel-del-formulario-publico.tsx`).
 */
export const MENSAJE_BUSQUEDA_FALLIDA = "No he podido buscar ahora. Prueba otra vez en un momento o pega un enlace del mapa.";

/** El punto → lo que lleva el campo oculto («39.459,-0.351»). */
export const valorDelCampoDelHotel = (p: { lat: number; lon: number }) => `${p.lat},${p.lon}`;

/**
 * Lo que llega en el campo oculto → el punto, SOLO si es exactamente «lat,lon» con 3
 * decimales como mucho y válido (`validarHotel`); cualquier otra cosa (un texto, una
 * dirección, más decimales) es `"no_vale"`: aquí no se busca nada. Vacío = `null`.
 */
export function hotelDelCampo(v: unknown): { lat: number; lon: number } | null | "no_vale" {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t) return null;
  const m = /^(-?\d{1,2}(?:\.\d{1,3})?),(-?\d{1,3}(?:\.\d{1,3})?)$/.exec(t);
  if (!m) return "no_vale";
  return validarHotel({ lat: Number(m[1]), lon: Number(m[2]) }) ?? "no_vale";
}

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

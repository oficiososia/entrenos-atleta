/**
 * DATOS DE MUESTRA del chat «Pregúntale a tu carrera»: el Maratón de Sevilla
 * de `carreras-de-muestra.json` (datos públicos), con su informe calculado
 * por las reglas de verdad (`cifrasDelInforme`), y una logística, un clima
 * típico y un entorno INVENTADOS (nombres «de muestra», no sitios reales).
 * Con `conTomas`, además, dos geles INVENTADOS («de muestra», cifras de
 * prueba) elegidos por la persona, la cafeína en «sí» y «sí», y el gel de la
 * carrera enlazado (confirmado) a uno de los suyos: así el informe trae sus
 * tomas (regla TM). Solo para las pruebas del chat; ninguna pantalla lo usa.
 */

import MUESTRAS from "./carreras-de-muestra.json";
import type { DatosDelChat } from "./chat-modelo";
import type { DatosDelLugar, LugarDelEntorno, TipoDelEntorno } from "./entorno-del-informe";
import { cifrasDelInforme } from "./informe";
import { entradaDelCatalogoDeFila } from "./modelo";
import type { ProductoDeLaCarrera, ProductoDelPlan } from "./productos";

const lugar = (tipo: TipoDelEntorno, nombre: string, lat: number, lon: number, distancia_m: number, datos: DatosDelLugar = {}): LugarDelEntorno => ({
  tipo,
  nombre,
  lat,
  lon,
  distancia_m,
  subtipo: null,
  referencia: "salida",
  osm: `node/${Math.abs(Math.round(lat * 1e6 + lon * 1e3))}`,
  datos,
});

/** La salida (Avenida de María Luisa) y la meta, situadas a mano para la muestra. */
export const SALIDA_DE_MUESTRA = { lat: 37.3772, lon: -5.9869 };
export const META_DE_MUESTRA = { lat: 37.3745, lon: -5.9888 };

const GEL = (n: number, nombre: string, hidratos_g: number, cafeina_mg: number): ProductoDelPlan => ({
  origen: "catalogo",
  producto_id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  marca: "Marca de muestra",
  nombre,
  tipo: "gel",
  unidad_ml: 60,
  unidad_g: null,
  hidratos_g,
  cafeina_mg,
  sodio_mg: 20,
  sodio_origen: "etiqueta",
  verificado: true,
  fuente_url: "https://ejemplo.org/ficha",
  verificado_at: "2026-11-29",
  certeza: null,
});

/** Los dos geles de muestra que elige la persona con `conTomas` (cifras de prueba). */
export const GEL_DE_MUESTRA = GEL(1, "Gel de muestra Naranja", 25, 0);
export const GEL_CAFEINA_DE_MUESTRA = GEL(2, "Gel de muestra Cafeína", 25, 50);

/** Lo que da la carrera en sus puestos de geles con `conTomas`: el de naranja, confirmado. */
export const GEL_DE_LA_CARRERA_DE_MUESTRA: ProductoDeLaCarrera = {
  da: "geles",
  texto_oficial: "gel de naranja de muestra",
  producto_id: GEL_DE_MUESTRA.producto_id,
  certeza: "confirmado",
  cafeina: false,
  fuente_url: "https://www.zurichmaratonsevilla.es/guia-del-corredor",
  verificado_at: "2026-11-29",
};

export function datosDeMuestra(hoy = "2027-01-10", { conTomas = false }: { conTomas?: boolean } = {}): DatosDelChat {
  const fila = (MUESTRAS as Array<Record<string, unknown>>).find((f) => f.clave === "maraton-sevilla")!;
  const carrera = entradaDelCatalogoDeFila({
    id: "muestra-maraton-sevilla",
    lat: 37.3891,
    lon: -5.9845,
    ...fila,
    // Lo típico de febrero en Sevilla, A MANO para la muestra (sin esto no hay bandas).
    clima_tipico: { mes: "febrero", aire_max_c: 18, aire_min_c: 7, aire_medio_c: 12, agua_c: null, viento_kmh: 12, humedad_pct: 70, nota: null },
    fuentes: { ...((fila.fuentes as Record<string, string>) ?? {}), "logistica.consigna": "https://www.zurichmaratonsevilla.es/guia-del-corredor" },
    logistica: {
      salida: { lugar: "Avenida de María Luisa", ...SALIDA_DE_MUESTRA },
      meta: { lugar: "Paseo de las Delicias", ...META_DE_MUESTRA },
      dorsal: {
        lugar: "FIBES",
        dias: [
          { fecha: "2027-02-19", desde: "10:00", hasta: "20:00" },
          { fecha: "2027-02-20", desde: "10:00", hasta: "20:00" },
        ],
        url: "https://www.zurichmaratonsevilla.es/recogida-dorsal",
      },
      consigna: { lugar: "Junto a la salida", cierre: "07:45" },
      cajones: { cierre: "08:15" },
    },
    ...(conTomas ? { avituallamientos: { ...(fila.avituallamientos as Record<string, unknown>), productos_ref: [GEL_DE_LA_CARRERA_DE_MUESTRA] } } : {}),
  });
  const { cifras } = cifrasDelInforme({
    carrera,
    respuestas: {
      objetivo: "mejorar",
      experiencia: "repite",
      marca_distancia: "media",
      marca_s: 6300,
      hidratos_entreno_g_h: "30_a_60",
      ...(conTomas ? { cafeina_quiere: "si", cafeina_probada: "si" } : {}),
    },
    prevision: null,
    adulto: true,
    hoy,
    ...(conTomas
      ? {
          productos: [GEL_DE_MUESTRA, GEL_CAFEINA_DE_MUESTRA],
          productos_de_la_carrera: [{ ref: GEL_DE_LA_CARRERA_DE_MUESTRA, producto: { ...GEL_DE_MUESTRA, certeza: "confirmado" } }],
        }
      : {}),
  });
  return {
    carrera,
    cifras,
    entorno: [
      lugar("supermercado", "Supermercado de muestra Sur", 37.3779, -5.9861, 110, { horario: "Mo-Sa 09:00-21:30; Su 09:00-15:00" }),
      lugar("supermercado", "Supermercado de muestra Centro", 37.3801, -5.9902, 440, { horario: "Mo-Sa 09:00-21:30; PH off" }),
      lugar("supermercado", "Supermercado de muestra Triana", 37.3818, -5.9937, 790, { horario: "lunes a sábado" }),
      lugar("hotel", "Hotel de muestra Meta", 37.3751, -5.9894, 340, { estrellas: 4, web: "https://hotel.ejemplo.es" }),
      lugar("hotel", "Hostal de muestra Parque", 37.3769, -5.9905, 330, { estrellas: 2 }),
      lugar("hotel", "Hotel de muestra Lejano", 37.3999, -5.9701, 2700, { estrellas: 3 }),
      lugar("farmacia", "Farmacia de muestra", 37.3787, -5.9866, 170, { horario: "24/7" }),
    ],
  };
}

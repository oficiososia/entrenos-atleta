/**
 * DATOS DE MUESTRA del chat «Pregúntale a tu carrera»: el Maratón de Sevilla
 * de `carreras-de-muestra.json` (datos públicos), con su informe calculado
 * por las reglas de verdad (`cifrasDelInforme`), y una logística, un clima
 * típico y un entorno INVENTADOS (nombres «de muestra», no sitios reales).
 * Solo para las pruebas del chat; ninguna pantalla lo usa.
 */

import MUESTRAS from "./carreras-de-muestra.json";
import type { DatosDelChat } from "./chat-modelo";
import type { DatosDelLugar, LugarDelEntorno, TipoDelEntorno } from "./entorno-del-informe";
import { cifrasDelInforme } from "./informe";
import { entradaDelCatalogoDeFila } from "./modelo";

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

export function datosDeMuestra(hoy = "2027-01-10"): DatosDelChat {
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
  });
  const { cifras } = cifrasDelInforme({
    carrera,
    respuestas: { objetivo: "mejorar", experiencia: "repite", marca_distancia: "media", marca_s: 6300, hidratos_entreno_g_h: "30_a_60" },
    prevision: null,
    adulto: true,
    hoy,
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

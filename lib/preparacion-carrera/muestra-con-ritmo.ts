/**
 * LA MUESTRA CON PLAN DE RITMO (`/enlace-de-muestra/listo-con-ritmo`, solo con
 * `PREPARAR_DE_MUESTRA=1`): la fila de las pruebas del informe
 * (`informe-impreso.fila-con-ocultas.json`, una versión de antes de pc-reglas-1.3, sin
 * gráfica ni tomas) con lo que trae una versión de hoy: el plan de ritmo por tramos
 * (desnivel y viento), sus pasos, sus tomas y la carga de hidratos comida a comida. Para mirar en local la vista web entera
 * (las capas y la gráfica que se dibuja, 3-dic) sin la base. Las tomas las reparte el
 * motor (`planDelInforme`) con un gel inventado; los tramos del ritmo son de muestra.
 * Nada de esto es de una persona.
 */
import type { InformeDeCarrera } from "./modelo";
import { planDelInforme, type PlanDelInforme } from "./plan";
import { MODELO_DEL_RITMO, type PlanDeRitmo, type TipoDeTramo, type VientoDelTramo } from "./plan-de-ritmo";
import type { EntradaDeLasReglas } from "./reglas";

const SALIDA = "08:30";
const DISTANCIA = 42.195;

/** [desde, hasta, tipo, viento, de cara km/h, s/km] */
const TRAMOS: ReadonlyArray<readonly [number, number, TipoDeTramo, VientoDelTramo, number, number]> = [
  [0, 11, "llano", "flojo", 3, 316],
  [11, 12.6, "subida", "cara", 14, 344],
  [12.6, 14, "bajada", "cara", 14, 305],
  [14, 21.1, "llano", "favor", -12, 309],
  [21.1, 27.5, "llano", "lado", 4, 318],
  [27.5, 28.6, "subida", "lado", 5, 340],
  [28.6, 30, "bajada", "lado", 5, 303],
  [30, DISTANCIA, "llano", "cara", 13, 327],
];

const PERFIL: Array<[number, number]> = [[0, 9], [6, 10], [9, 12], [11, 14], [12.6, 38], [14, 12], [20, 8], [26, 9], [27.5, 12], [28.6, 34], [30, 10], [36, 8], [DISTANCIA, 9]];

const reloj = (hhmm: string, s: number) => {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  const t = Math.round(h * 60 + m + s / 60);
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

function planDeRitmoDeMuestra(): PlanDeRitmo {
  let desde_s = 0;
  const tramos = TRAMOS.map(([a, b, tipo, viento, cara, s_km]) => {
    const tiempo_s = Math.round(s_km * (b - a));
    const t = {
      desde_km: a,
      hasta_km: b,
      tipo,
      pendiente_pct: tipo === "subida" ? 1.6 : tipo === "bajada" ? -1.8 : 0,
      desnivel_m: tipo === "subida" ? 24 : tipo === "bajada" ? -25 : 0,
      viento,
      viento_kmh: 24,
      de_cara_kmh: cara,
      hora: reloj(SALIDA, desde_s + tiempo_s / 2),
      coste_relativo: 1,
      viento_s_km: viento === "cara" ? 6 : viento === "favor" ? -4 : 0,
      desde_s,
      tiempo_s,
      s_km,
    };
    desde_s += tiempo_s;
    return t;
  });
  return { aplica: true, motivo: null, con_perfil: true, llano: false, viento: "prevision", distancia_km: DISTANCIA, objetivo_s: desde_s, banda_s: 300, tramos, perfil: PERFIL, modelo: MODELO_DEL_RITMO, regla: "RD", grado: "baja" } as PlanDeRitmo;
}

/** Los pasos (cada 5 km, la media y la meta) con su hora, del plan de ritmo. */
function pasosDe(r: PlanDeRitmo, banda: number): NonNullable<PlanDelInforme["pasos"]> {
  const en = (km: number) => {
    const t = r.tramos.find((x) => km <= x.hasta_km + 1e-9) ?? r.tramos.at(-1)!;
    return t.desde_s + (km - t.desde_km) * t.s_km;
  };
  const kms: Array<[number, "km" | "media" | "meta"]> = [[5, "km"], [10, "km"], [15, "km"], [20, "km"], [21.1, "media"], [25, "km"], [30, "km"], [35, "km"], [40, "km"], [DISTANCIA, "meta"]];
  return kms.map(([km, tipo]) => {
    const s = en(km);
    const d = (banda * km) / DISTANCIA;
    return { km, tipo, tiempo_s: { rapido: Math.round(s - d), lento: Math.round(s + d) }, hora: { desde: reloj(SALIDA, s - d), hasta: reloj(SALIDA, s + d) } };
  }) as NonNullable<PlanDelInforme["pasos"]>;
}

/** El plan del motor de hoy (las tomas con un gel de 25 g en los puestos; la carga comida a comida, pc-reglas-1.4+). */
function planDeHoy(): PlanDelInforme {
  const e: EntradaDeLasReglas = {
    distancia: "marathon",
    deporte: "run",
    fecha: "2027-02-21",
    hora_salida: SALIDA,
    metros: { natacion: null, bici: null, carrera: 42195 },
    puntos: [{ tramo: "carrera", km: "5; 10; 15; 20; 25; 30; 35; 40", da: ["agua", "isotónica"] }],
    respuestas: { objetivo: "mejorar", tiempo_objetivo_min: 225 } as EntradaDeLasReglas["respuestas"],
    clima: null,
    adulto: true,
    hoy: "2027-02-19",
    productos: [
      { origen: "libre", producto_id: null, marca: null, nombre: "Gel de 25 g", tipo: "gel", unidad_ml: null, unidad_g: null, hidratos_g: 25, cafeina_mg: 0, sodio_mg: null, sodio_origen: "sin_dato", verificado: true, fuente_url: null, verificado_at: null, certeza: null },
    ] as EntradaDeLasReglas["productos"],
  };
  return planDelInforme(e);
}

/** La fila de muestra con el plan de ritmo, sus pasos, sus tomas y la carga comida a comida de hoy (con sus equivalencias). */
export function conPlanDeRitmo(fila: InformeDeCarrera): InformeDeCarrera {
  const plan = fila.cifras?.plan as PlanDelInforme | undefined;
  if (!fila.cifras || !plan) return fila;
  const ritmo_por_tramos = planDeRitmoDeMuestra();
  const pasos = pasosDe(ritmo_por_tramos, ritmo_por_tramos.banda_s);
  const hoy = planDeHoy();
  return { ...fila, cifras: { ...fila.cifras, plan: { ...plan, ritmo_por_tramos, pasos, tomas: hoy.tomas, carga: hoy.carga, comida_previa: hoy.comida_previa } } } as InformeDeCarrera;
}

/**
 * «MI HOTEL» DE MUESTRA (`/enlace-de-muestra/listo-con-hotel`, 4-dic): un hotel a 1,4 km por
 * calles de la salida (18 min andando), como lo deja `rutas-a-pie.ts` al generar. Para mirar
 * la fila «Salir del hotel» de «Mañana» y de la ficha del día. Inventado.
 */
export function conHotelDeMuestra(fila: InformeDeCarrera): InformeDeCarrera {
  const hotel = {
    punto: { lat: 37.383, lon: -5.99 },
    trayectos: [{ destinos: ["salida", "meta"], lat: 37.3756, lon: -5.9871, linea_m: 1_150, calles_m: 1_400 }],
    tiendas: [],
    calculado: "2026-12-01",
    datos_osm: null,
    trote: null,
  };
  return { ...fila, entradas: { ...fila.entradas, entorno: { ...(fila.entradas.entorno ?? { lugares: [] }), hotel } } } as InformeDeCarrera;
}

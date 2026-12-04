/**
 * EL ÍNDICE DEL PLAN EN LA WEB (encargo del dueño, 4-dic: «al inicio, qué contiene el plan, de un
 * vistazo»). Lo pinta `components/preparacion-carrera/indice-del-plan.tsx` bajo la portada de la vista
 * web (`informe-web.tsx`); el papel (`informe-impreso.tsx`, espejo del entrenador) no cambia.
 *
 *   · `seccionesDelPapel`: las secciones que el papel pinta, EN SU ORDEN. De aquí sale el número de
 *     cada una, el mismo que el contador de CSS pone delante de cada título en pantalla
 *     (`informe-impreso.module.css`, «el lenguaje de la guía en pantalla»). Las condiciones son las
 *     del papel (lo oculto no sale; sin mapas, no hay recorrido…); la de la logística la decide el
 *     componente (`hayLogisticaQuePintar`, que vive con su pintor) y entra por parámetro. Un test
 *     compara este orden con los títulos del papel pintado (`indice-del-plan.test.tsx`).
 *   · `indiceDelPlan`: las entradas del índice, con UN dato que se lee de un vistazo (el tiempo y el
 *     ritmo, los g/h, la hora de salida, los puestos…). Nada de IA ni de prosa: cifras de
 *     `cifras.plan`, con los formatos del informe. Puro.
 */
import { resumenesDeLasCapas } from "./capas-del-informe";
import { fmtFecha, fmtRango, fmtRangoDeRitmo, seccionDespuesDeMeta, TITULOS_DE_SECCION } from "./informe";
import type { ClaveDeSeccion, FotoDeLaCarrera, InformeDeCarrera } from "./modelo";
import { CLAVES_DE_SECCION, estaVisible } from "./motor/secciones";
import type { PlanDelInforme } from "./plan";
import { fmtTiempoFinal } from "./rango";

type LoQueLee = Pick<InformeDeCarrera, "entradas" | "cifras" | "secciones">;

/**
 * El orden del papel (`informe-impreso.tsx`): el de sus `<section>` de arriba abajo, que es el ORDEN
 * CANÓNICO (`CLAVES_DE_SECCION`, motor/secciones.ts: el mismo de la guía y del A4 del entrenador).
 * Fuera las que el papel no pinta como sección (la portada y la frase son de la guía; la nota va en
 * su recuadro, sin número; el cierre es el pie).
 */
const ORDEN_DEL_PAPEL: readonly ClaveDeSeccion[] = CLAVES_DE_SECCION.filter((k) => k !== "portada" && k !== "nota" && k !== "frase" && k !== "cierre");

/** Las secciones que el papel pinta, en su orden (la primera es la 1). */
export function seccionesDelPapel(informe: LoQueLee, o: { mapas: number; conLogistica: boolean }): ClaveDeSeccion[] {
  const plan = informe.cifras?.plan as PlanDelInforme | undefined;
  const c = informe.cifras;
  if (!plan || !c) return [];
  const ve = (k: ClaveDeSeccion) => estaVisible(informe.secciones, k);
  const esta: Record<ClaveDeSeccion, boolean> = {
    resumen: ve("resumen"),
    prueba: ve("prueba"),
    recorrido: o.mapas > 0 && ve("recorrido"),
    logistica: o.conLogistica && ve("logistica"),
    dia_d: !!c.dia_d && c.dia_d.filas.length > 0 && ve("dia_d"),
    avituallamientos: ve("avituallamientos"),
    nutricion: ve("nutricion"),
    despues_de_meta: !!seccionDespuesDeMeta(plan) && ve("despues_de_meta"),
    dias_previos: ve("dias_previos"),
    gestion: ve("gestion"),
    // El material sale siempre que lo haya: ocultarlo quita la lista, no la normativa.
    material: !!c.material,
    tiempo: ve("tiempo"),
    entorno: !!informe.entradas?.entorno && (informe.entradas.entorno.lugares?.length ?? 0) > 0 && ve("entorno"),
  } as Record<ClaveDeSeccion, boolean>;
  return ORDEN_DEL_PAPEL.filter((k) => esta[k]);
}

export interface EntradaDelIndice {
  clave: ClaveDeSeccion;
  /** El número de la sección en el papel (el mismo que lleva su título en pantalla). */
  n: number;
  /** Cómo se llama en el índice: el título de su sección («Comer y beber»). */
  titulo: string;
  /** La cifra que se lee de un vistazo; null si la sección no tiene una. */
  dato: string | null;
  /** Una línea corta con lo que acompaña al dato. */
  detalle: string | null;
}

/**
 * Las que van al índice. Se llaman COMO SU SECCIÓN (`TITULOS_DE_SECCION`, el título canónico de
 * motor/secciones.ts): el índice, el título del papel, la guía y el A4 dicen lo mismo (mejora 10).
 */
const DEL_INDICE: ReadonlySet<ClaveDeSeccion> = new Set(["gestion", "avituallamientos", "nutricion", "dias_previos", "logistica", "dia_d", "despues_de_meta", "tiempo"]);

const km = (v: number) => (Math.round(v * 10) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 });

/** Las entradas del índice, en el orden del papel, con su número y su dato. */
export function indiceDelPlan(informe: LoQueLee & Pick<InformeDeCarrera, "entradas">, o: { mapas: number; conLogistica: boolean }): EntradaDelIndice[] {
  const plan = informe.cifras?.plan as PlanDelInforme | undefined;
  const carrera = informe.entradas?.carrera as FotoDeLaCarrera | undefined;
  const c = informe.cifras;
  if (!plan || !c || !carrera) return [];
  const orden = seccionesDelPapel(informe, o);
  const resumenes = resumenesDeLasCapas(informe as InformeDeCarrera, o.mapas);
  const fuera: EntradaDelIndice[] = [];
  orden.forEach((clave, i) => {
    if (!DEL_INDICE.has(clave)) return;
    const titulo = TITULOS_DE_SECCION[clave];
    const { dato, detalle } = datoDe(clave, plan, c, carrera, resumenes[clave]?.resumen ?? null);
    fuera.push({ clave, n: i + 1, titulo, dato, detalle });
  });
  return fuera;
}

function datoDe(
  clave: ClaveDeSeccion,
  plan: PlanDelInforme,
  c: NonNullable<InformeDeCarrera["cifras"]>,
  carrera: FotoDeLaCarrera,
  resumen: string | null,
): { dato: string | null; detalle: string | null } {
  switch (clave) {
    case "gestion": {
      const t = plan.ritmo.tramos[0];
      if (plan.ritmo.aplica && plan.ritmo.tiempo_s) return { dato: fmtTiempoFinal(plan.ritmo.tiempo_s), detalle: t ? fmtRangoDeRitmo(t.s_km) : null };
      if (plan.bici.aplica && plan.bici.pct_ftp) return { dato: fmtRango(plan.bici.pct_ftp, "% FTP"), detalle: "en la bici" };
      return { dato: null, detalle: resumen };
    }
    case "nutricion": {
      const tomas = (plan.tomas?.tramos ?? []).reduce((n, t) => n + t.tomas.length, 0);
      // Entero, nunca «g/h» suelto (juez 4-dic, I3): «30–60 g» · «de hidratos por hora, en 4 tomas».
      if (plan.hidratos.g_h) return { dato: fmtRango(plan.hidratos.por_tramo?.bici ?? plan.hidratos.g_h, "g"), detalle: `de hidratos por hora${tomas > 0 ? `, en ${tomas} ${tomas === 1 ? "toma" : "tomas"}` : ""}` };
      return { dato: null, detalle: plan.hidratos.tipo === "poco" ? "Poco o enjuague" : "Sin hidratos en carrera" };
    }
    case "avituallamientos": {
      const puestos = plan.avituallamientos.tramos.flatMap((t) => t.puestos);
      if (puestos.length === 0) return { dato: null, detalle: null };
      return { dato: `${puestos.length} ${puestos.length === 1 ? "puesto" : "puestos"}`, detalle: `el primero en el km ${km(Math.min(...puestos.map((p) => p.km)))}` };
    }
    case "dias_previos":
      // Los gramos por kilo, en palabras (juez 4-dic, I3).
      if (plan.carga.aplica && plan.carga.gkg_dia) return { dato: fmtRango(plan.carga.gkg_dia, "g"), detalle: "de hidratos por kilo de tu peso, al día de carga" };
      return { dato: null, detalle: resumen };
    case "dia_d": {
      const hora = plan.salida?.hora ?? carrera.hora_salida ?? null;
      return { dato: hora, detalle: hora ? (plan.salida?.oleada ? `tu salida, oleada ${plan.salida.oleada.n}` : "la salida") : null };
    }
    case "logistica":
      return { dato: null, detalle: resumen };
    case "tiempo": {
      const cl = c.clima;
      if (cl && cl.aire_max_c !== null) return { dato: `${km(cl.aire_max_c)} °C`, detalle: cl.origen === "prevision" ? `máxima, previsión del ${fmtFecha((cl.consultado_at ?? "").slice(0, 10) || null, false)}` : "máxima, lo típico del mes" };
      return { dato: null, detalle: resumen };
    }
    case "despues_de_meta":
      return { dato: null, detalle: resumen };
    default:
      return { dato: null, detalle: resumen };
  }
}

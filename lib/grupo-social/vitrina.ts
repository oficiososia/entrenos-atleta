/**
 * LA VITRINA de insignias del atleta (`/grupo`, «Mis insignias»): lo que ya
 * ganó, lo que ha conseguido y el cron aún no le ha dado, y lo que le falta
 * para las próximas.
 *
 * Dos entradas de la base: `grupo_insignias_de()` (las otorgadas, que solo
 * escribe el cron) y `grupo_mis_estadisticas_para_insignias()` (su serie, en
 * snake_case). `entradaDeEstadisticas` traduce la serie a la entrada de
 * `evaluarInsignias` / `proximas` (`insignias.ts`, ESPEJO); `vitrinaDe`
 * monta lo que se pinta. Aquí NO se otorga nada: evaluar es solo para ENSEÑAR
 * el progreso al momento (otorgar es del cron del entrenador).
 *
 * PURO; lo prueba `vitrina.test.ts`. Lo llama `lib/grupo-social/lecturas.ts`.
 */

import type { FilaEstadisticas, FilaInsignia } from "@/lib/grupo-social/contrato";
import {
  esClaveInsignia,
  evaluarInsignias,
  DEPORTES_CON_DESNIVEL,
  periodoDeDesnivel,
  periodoDeDistancia,
  proximas,
  separarRecords,
  tituloDeInsignia,
  catalogoDeInsignias,
  claveDeMetaDelMes,
  claveDeRecordDelGrupo,
  porDeporteDeMes,
  periodoDelAnio,
  type ClaveInsignia,
  type DeporteDeHito,
  type EntradaInsignias,
} from "@/lib/grupo-social/insignias";
import { proximosLogros } from "@/lib/grupo-social/logros";
import { NOMBRE_DE_META, nombreDelMes, type FilaMetaMes } from "@/lib/grupo-social/metas-mes";
import { PARAMETROS_GRUPO_SOCIAL, type ParametrosGrupoSocial } from "@/lib/grupo-social/parametros";

const num = (x: unknown): number => {
  const n = typeof x === "number" ? x : Number(x);
  return Number.isFinite(n) ? n : 0;
};
const texto = (x: unknown): string => (typeof x === "string" ? x : "");
const lista = (x: unknown): Record<string, unknown>[] =>
  Array.isArray(x) ? x.filter((e): e is Record<string, unknown> => !!e && typeof e === "object") : [];

const DEPORTES_HITO: readonly DeporteDeHito[] = ["natacion", "carrera", "ciclismo"];

/**
 * Las filas de `grupo_mis_estadisticas_para_insignias` (una por ficha; casi
 * siempre una) → la entrada de `insignias.ts`. Se queda SOLO con la de
 * `athleteId` (la ficha del grupo, `leerMiGrupo`): con varias fichas, coger
 * otra mezclaría el progreso de dos grupos. Lo que no tiene forma se descarta
 * (la base manda jsonb).
 *
 * Por semana llegan `planificadas`, `hechas`, `nados_hechos`,
 * `segundos_hechos` y `meta_alcanzada` (20261102210000): ni lesiones ni cifras
 * del grupo. `meta_alcanzada` solo la recibe el cron (al atleta le llega
 * `null`); aquí se fuerza a `null` aunque llegara, y así `meta_del_grupo` nunca
 * sale como «en camino» (`vitrinaDe`).
 */
export function entradaDeEstadisticas(
  /** Lo que devolvió la RPC, tal cual (`FilaEstadisticas`, sin fiarse de su forma). */
  crudas: readonly unknown[],
  athleteId: string,
): EntradaInsignias {
  const filas = lista(crudas) as Partial<Record<keyof FilaEstadisticas, unknown>>[];
  const f = filas.find((x) => x.athlete_id === athleteId);
  if (!f) return { semanas: [], meses: [], records: [], desniveles: [], logros: [], ganadas: [] };
  return {
    semanas: lista(f.semanas)
      .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(texto(s.semana)))
      .map((s) => ({
        semana: texto(s.semana),
        planificadas: num(s.planificadas),
        hechas: num(s.hechas),
        nadosHechos: num(s.nados_hechos),
        segundosHechos: num(s.segundos_hechos),
        // Ver arriba: `meta_del_grupo` solo la decide y otorga el cron.
        metaAlcanzada: null,
      })),
    meses: lista(f.meses)
      .filter((m) => /^\d{4}-\d{2}$/.test(texto(m.mes)))
      .map((m) => ({
        mes: texto(m.mes),
        segundos: num(m.segundos),
        planificadas: num(m.planificadas),
        hechas: num(m.hechas),
        porDeporte: porDeporteDeMes(m.por_deporte),
      })),
    // Distancia, desnivel por salida y logros viajan juntos en `records` (ver `separarRecords`).
    ...separarRecords(Array.isArray(f.records) ? f.records : []),
    ganadas: lista(f.ganadas)
      .filter((g) => esClaveInsignia(g.clave))
      .map((g) => ({ clave: g.clave as ClaveInsignia, periodo: texto(g.periodo) })),
  };
}

export interface InsigniaEnVitrina {
  clave: ClaveInsignia;
  /** El periodo de la base (la última vez): el dorsal de una «primera distancia» sale de él. */
  periodo: string;
  /** «8 semanas seguidas», «Primeros 21,1 km corriendo». */
  titulo: string;
  descripcion: string;
  /** Cuántas veces la tiene (las semanales y mensuales se repiten). */
  veces: number;
  /** La última vez, ISO (para ordenar). `null` en las «en camino». */
  ultima: string | null;
  /** Solo «en camino» que no llegan esta noche: cuándo se entrega («El 1 de diciembre, al cerrar el mes»). */
  entrega?: string;
}

export interface ProximaInsignia {
  clave: ClaveInsignia;
  /** El periodo que tendrá al ganarla (el dorsal del hito); vacío si no lo lleva. */
  periodo: string;
  titulo: string;
  /** «3 de 4 semanas», «7,5 de 10 km». */
  progreso: string;
  /** 0-1, para la barra. */
  fraccion: number;
}

/** Cuántas próximas se ven en la tarjeta de «Mis insignias»; el resto, en «Ver todas». */
export const PROXIMAS_A_LA_VISTA = 3;

/** Las próximas más cerca de ganarse: más progreso primero; a igualdad, el orden de siempre. */
export function proximasMasCerca(proximas: readonly ProximaInsignia[], n = PROXIMAS_A_LA_VISTA): ProximaInsignia[] {
  return proximas
    .map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.fraccion - a.p.fraccion || a.i - b.i)
    .slice(0, n)
    .map(({ p }) => p);
}

export interface Vitrina {
  ganadas: InsigniaEnVitrina[];
  /** Conseguidas según su serie y que el cron de la noche aún no ha otorgado. */
  enCamino: InsigniaEnVitrina[];
  proximas: ProximaInsignia[];
}

function km(metros: number): string {
  return (metros / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 });
}

/**
 * Lo que se pinta. Las ganadas se agrupan por título (las «primera
 * distancia» de cada distancia por separado; las semanales, juntas con su
 * número de veces), de la más reciente a la más antigua.
 */
export function vitrinaDe(
  otorgadas: readonly Pick<FilaInsignia, "clave" | "periodo" | "ganada_en">[],
  entrada: EntradaInsignias | null,
  hoy: string,
  p: ParametrosGrupoSocial = PARAMETROS_GRUPO_SOCIAL,
  /** Las metas del mes en curso (`grupo_metas_mes`): de ellas salen «Meta del mes» y «Récord del grupo». */
  metas: readonly FilaMetaMes[] = [],
): Vitrina {
  const catalogo = catalogoDeInsignias(p);
  const porTitulo = new Map<string, InsigniaEnVitrina>();
  for (const o of otorgadas) {
    if (!esClaveInsignia(o.clave)) continue;
    const titulo = tituloDeInsignia(o.clave, o.periodo, p);
    const ya = porTitulo.get(titulo);
    if (ya) {
      ya.veces += 1;
      if (ya.ultima === null || o.ganada_en > ya.ultima) {
        ya.ultima = o.ganada_en;
        ya.periodo = o.periodo;
      }
    } else {
      porTitulo.set(titulo, {
        clave: o.clave,
        periodo: o.periodo,
        titulo,
        descripcion: catalogo[o.clave].descripcion,
        veces: 1,
        ultima: o.ganada_en,
      });
    }
  }
  const ganadas = [...porTitulo.values()].sort((a, b) => (b.ultima ?? "").localeCompare(a.ultima ?? ""));

  const metasMes = deLasMetas(metas, otorgadas, hoy, p);
  if (!entrada) return { ganadas, enCamino: metasMes.enCamino, proximas: metasMes.proximas };

  // Lo que el cron le dará esta noche: lo nuevo según su serie, sin lo ya otorgado.
  const yaOtorgadas = new Set(otorgadas.map((o) => `${o.clave}|${o.periodo}`));
  const nuevas = evaluarInsignias(
    { ...entrada, ganadas: [...entrada.ganadas, ...otorgadas.filter((o) => esClaveInsignia(o.clave)).map((o) => ({ clave: o.clave, periodo: o.periodo }))] },
    { hoy, parametros: p },
  )
    // `meta_del_grupo` depende del grupo entero, que el atleta no ve: solo se enseña ganada.
    .filter((n) => n.clave !== "meta_del_grupo")
    .filter((n) => !yaOtorgadas.has(`${n.clave}|${n.periodo}`));
  const enCamino = nuevas.map((n) => ({
    clave: n.clave,
    periodo: n.periodo,
    titulo: tituloDeInsignia(n.clave, n.periodo, p),
    descripcion: catalogo[n.clave].descripcion,
    veces: 1,
    ultima: null,
  }));

  const pr = proximas(entrada, hoy, p);
  const prox: ProximaInsignia[] = [];
  if (pr.siguienteRacha !== null) {
    const clave = `racha_${pr.siguienteRacha}` as ClaveInsignia;
    prox.push({
      clave: esClaveInsignia(clave) ? clave : "semana_cumplida",
      periodo: "",
      titulo: `${pr.siguienteRacha} semanas seguidas`,
      progreso: `${pr.racha} de ${pr.siguienteRacha} semanas`,
      fraccion: Math.min(1, pr.racha / pr.siguienteRacha),
    });
  }
  // El agua: el siguiente peldaño de semanas seguidas con sus nados.
  if (pr.siguienteAgua !== null) {
    const periodo = `+${pr.siguienteAgua}`;
    prox.push({
      clave: "agua_constante",
      periodo,
      titulo: tituloDeInsignia("agua_constante", periodo, p),
      progreso: `${pr.aguaSeguidas} de ${pr.siguienteAgua} semanas con ${p.aguaNadosPorSemana} nados`,
      fraccion: Math.min(1, pr.aguaSeguidas / pr.siguienteAgua),
    });
  }
  // Las semanas cumplidas del año y los meses constantes seguidos: el siguiente peldaño.
  if (pr.siguienteCumplidasAnio !== null) {
    const periodo = periodoDelAnio(pr.siguienteCumplidasAnio, hoy.slice(0, 4));
    prox.push({
      clave: "semana_cumplida",
      periodo,
      titulo: tituloDeInsignia("semana_cumplida", periodo, p),
      progreso: `${pr.cumplidasAnio} de ${pr.siguienteCumplidasAnio} semanas este año`,
      fraccion: Math.min(1, pr.cumplidasAnio / pr.siguienteCumplidasAnio),
    });
  }
  if (pr.siguienteMesesConstantes !== null) {
    const periodo = `${pr.siguienteMesesConstantes}-${hoy.slice(0, 7)}`;
    prox.push({
      clave: "mes_constante",
      periodo,
      titulo: tituloDeInsignia("mes_constante", periodo, p),
      progreso: `${pr.mesesConstantes} de ${pr.siguienteMesesConstantes} meses`,
      fraccion: Math.min(1, pr.mesesConstantes / pr.siguienteMesesConstantes),
    });
  }
  for (const d of DEPORTES_HITO) {
    const h = pr.siguienteHito[d];
    if (!h) continue;
    const periodo = periodoDeDistancia(d, h.hito);
    prox.push({
      clave: "primera_distancia",
      periodo,
      titulo: tituloDeInsignia("primera_distancia", periodo, p),
      progreso: h.mejor > 0 ? `Tu mejor: ${km(h.mejor)} de ${km(h.hito)} km` : `Aún sin ${km(h.hito)} km`,
      fraccion: Math.min(1, h.mejor / h.hito),
    });
  }
  for (const d of DEPORTES_CON_DESNIVEL) {
    const h = pr.siguienteDesnivel[d];
    if (!h) continue;
    const periodo = periodoDeDesnivel(d, h.hito);
    prox.push({
      clave: "desnivel",
      periodo,
      titulo: tituloDeInsignia("desnivel", periodo, p),
      progreso: h.mejor > 0 ? `Tu mejor: ${Math.round(h.mejor)} de ${h.hito} m` : `Aún sin ${h.hito} m en una salida`,
      fraccion: Math.min(1, h.mejor / h.hito),
    });
  }
  for (const l of proximosLogros(entrada.logros ?? [], entrada.meses, hoy, p)) {
    prox.push({ clave: l.clave, periodo: l.periodo, titulo: l.titulo, progreso: l.progreso, fraccion: l.fraccion });
  }
  return { ganadas, enCamino: [...enCamino, ...metasMes.enCamino], proximas: [...metasMes.proximas, ...prox] };
}

/**
 * «Meta del mes» y «Récord del grupo» del mes en curso. EN CAMINO si el grupo
 * ya llegó (o batió su récord) y el atleta ha aportado algo ese mes en ese
 * deporte (`mi_parte` > 0): se entrega al cerrar el mes, el día 1. PRÓXIMAS,
 * las metas aún sin alcanzar en las que ha aportado, con el % del grupo si la
 * base manda cifras (grupo pequeño: sin barra). Nunca «te faltan X».
 */
function deLasMetas(
  metas: readonly FilaMetaMes[],
  otorgadas: readonly Pick<FilaInsignia, "clave" | "periodo">[],
  hoy: string,
  p: ParametrosGrupoSocial,
): { enCamino: InsigniaEnVitrina[]; proximas: ProximaInsignia[] } {
  const catalogo = catalogoDeInsignias(p);
  const ya = new Set(otorgadas.map((o) => `${o.clave}|${o.periodo}`));
  const enCamino: InsigniaEnVitrina[] = [];
  const proximas: ProximaInsignia[] = [];
  const mesActual = hoy.slice(0, 7);
  const entrega = `El día 1 de ${nombreDelMes(mesSiguiente(mesActual))}, al cerrar el mes.`;
  for (const f of metas) {
    if (f.mes !== mesActual || f.modo === "sin_meta" || !(f.mi_parte != null && f.mi_parte > 0)) continue;
    const claves = [
      ...(f.alcanzada ? [claveDeMetaDelMes(f.clave)] : []),
      ...(f.record_batido ? [claveDeRecordDelGrupo(f.clave)] : []),
    ];
    for (const clave of claves) {
      if (ya.has(`${clave}|${f.mes}`)) continue;
      enCamino.push({
        clave,
        periodo: f.mes,
        titulo: tituloDeInsignia(clave, f.mes, p),
        descripcion: catalogo[clave].descripcion,
        veces: 1,
        ultima: null,
        entrega,
      });
    }
    if (!f.alcanzada) {
      const conCifras = f.hecho != null && f.objetivo != null && f.objetivo > 0;
      const fraccion = conCifras ? Math.min(1, f.hecho! / f.objetivo!) : 0;
      proximas.push({
        clave: claveDeMetaDelMes(f.clave),
        periodo: f.mes,
        titulo: tituloDeInsignia(claveDeMetaDelMes(f.clave), f.mes, p),
        progreso: conCifras
          ? `El grupo lleva el ${Math.round(fraccion * 100)} % de la meta ${f.clave === "total" ? "del mes" : `de ${NOMBRE_DE_META[f.clave].toLowerCase()}`}`
          : "El grupo está en marcha este mes",
        fraccion,
      });
    }
  }
  return { enCamino, proximas };
}

/** «2026-11» → «2026-12». */
function mesSiguiente(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return m === 12 ? `${a! + 1}-01` : `${a}-${String(m! + 1).padStart(2, "0")}`;
}

/** Cuántos días una insignia ganada se celebra al abrirla (el desbloqueo de su hoja). */
export const DIAS_DE_RECIEN_GANADA = 7;

/**
 * ¿Recién ganada? Las «en camino» (conseguidas, el cron se las da esta noche)
 * y las otorgadas en los últimos `DIAS_DE_RECIEN_GANADA` días. Su hoja de
 * detalle la celebra con el desbloqueo (`components/grupo-social/vitrina.tsx`).
 */
export function esRecienGanada(i: Pick<InsigniaEnVitrina, "ultima">, ahora: Date = new Date(), dias = DIAS_DE_RECIEN_GANADA): boolean {
  if (i.ultima === null) return true;
  const t = Date.parse(i.ultima);
  return Number.isFinite(t) && ahora.getTime() - t <= dias * 86_400_000;
}

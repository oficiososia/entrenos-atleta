/**
 * LO QUE SE DIBUJA de cada insignia: su silueta, su caja dentro de los
 * 120 × 120, su metal y el esmalte de su campo. Las claves, los nombres y el
 * periodo son del catálogo del grupo (`lib/grupo-social/insignias.ts`, ESPEJO
 * de entrenos-online): aquí solo se lee de él, no se copia.
 *
 * `detalleDeInsignia` es el ÚNICO sitio que traduce lo que guarda la base (el
 * `periodo`) a lo que necesita el dibujo (el `detalle`): la «primera
 * distancia» guarda «deporte-metros» («carrera-21097») y el dorsal pinta el
 * deporte y los kilómetros.
 *
 * Pura. La usan `insignia.tsx`, `escenas.tsx` y la sección Grupo
 * (`components/grupo-social/`).
 */

import {
  deporteDeMesRecord,
  metaDeInsignia,
  periodoDeDesnivel,
  periodoDeDistancia,
  tituloDeInsignia,
  type ClaveInsignia,
  type DeporteConDesnivel,
  type DeporteDeHito,
} from "@/lib/grupo-social/insignias";

import { CLAVES_DE_LOGRO, type ClaveDeLogro } from "@/lib/grupo-social/logros";
import { CLAVES_META, type ClaveMeta } from "@/lib/grupo-social/metas-mes";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";

import type { Caja, Forma } from "./formas";
import type { Esmalte, Metal } from "./materiales";

/** Lo que lee el dibujo: la «primera distancia», `deporte` y `metros`. */
export type DetalleDeInsignia = Readonly<Record<string, number | string>>;

export interface FichaVisual {
  forma: Forma;
  caja: Caja;
  metal: Exclude<Metal, "mate">;
  campo: Esmalte;
}

export const FICHAS: Record<ClaveInsignia, FichaVisual> = {
  semana_cumplida: { forma: "pastilla", caja: { x: 6, y: 29, w: 108, h: 60 }, metal: "oro", campo: "noche" },
  mes_constante: { forma: "hoja", caja: { x: 22, y: 22, w: 76, h: 82 }, metal: "oro", campo: "papel" },
  vuelta: { forma: "arco", caja: { x: 20, y: 14, w: 80, h: 90 }, metal: "oro", campo: "papel" },
  agua_constante: { forma: "ola", caja: { x: 16, y: 18, w: 88, h: 86 }, metal: "plata", campo: "natacion" },
  meta_del_grupo: { forma: "escudo", caja: { x: 20, y: 16, w: 80, h: 90 }, metal: "oro", campo: "noche" },
  mes_record: { forma: "cumbre", caja: { x: 18, y: 12, w: 84, h: 92 }, metal: "oro", campo: "noche" },
  racha_4: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "cobre", campo: "noche" },
  racha_8: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "plata", campo: "noche" },
  racha_12: { forma: "disco", caja: { x: 23, y: 15, w: 74, h: 74 }, metal: "oro", campo: "noche" },
  racha_26: { forma: "disco", caja: { x: 25, y: 16, w: 70, h: 70 }, metal: "oro", campo: "noche" },
  primera_distancia: { forma: "dorsal", caja: { x: 12, y: 28, w: 96, h: 66 }, metal: "plata", campo: "papel" },
  desnivel: { forma: "cumbre", caja: { x: 18, y: 12, w: 84, h: 92 }, metal: "plata", campo: "noche" },
  // Logros: escena genérica «emblema» (cifra + rótulo + adorno); el metal sube con el escalón.
  salida_larga: { forma: "hoja", caja: { x: 22, y: 22, w: 76, h: 82 }, metal: "plata", campo: "papel" },
  gran_fondo: { forma: "escudo", caja: { x: 20, y: 16, w: 80, h: 90 }, metal: "oro", campo: "noche" },
  brick: { forma: "dorsal", caja: { x: 12, y: 28, w: 96, h: 66 }, metal: "plata", campo: "papel" },
  triatleta: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "plata", campo: "noche" },
  aniversario: { forma: "arco", caja: { x: 20, y: 14, w: 80, h: 90 }, metal: "oro", campo: "papel" },
  sesiones: { forma: "pastilla", caja: { x: 6, y: 29, w: 108, h: 60 }, metal: "plata", campo: "noche" },
  horario: { forma: "arco", caja: { x: 20, y: 14, w: 80, h: 90 }, metal: "plata", campo: "noche" },
  racha_dias: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "plata", campo: "papel" },
  animador: { forma: "escudo", caja: { x: 20, y: 16, w: 80, h: 90 }, metal: "plata", campo: "papel" },
  km_anio: { forma: "hoja", caja: { x: 22, y: 22, w: 76, h: 82 }, metal: "plata", campo: "noche" },
  desnivel_mes: { forma: "cumbre", caja: { x: 18, y: 12, w: 84, h: 92 }, metal: "plata", campo: "noche" },
  // Metas del mes del grupo (fase 2): escudo del grupo («Meta del mes») y cumbre
  // («Récord del grupo»), con el emblema del mes y el disco del deporte. Plata la
  // meta de un deporte, oro la del Total y cualquier récord.
  ...fichasDeMetas(),
};

function fichasDeMetas(): Record<`meta_mes_${ClaveMeta}` | `record_grupo_${ClaveMeta}`, FichaVisual> {
  const escudo = { forma: "escudo", caja: { x: 20, y: 16, w: 80, h: 90 }, campo: "noche" } as const;
  const cumbre = { forma: "cumbre", caja: { x: 18, y: 12, w: 84, h: 92 }, campo: "noche" } as const;
  const out = {} as Record<`meta_mes_${ClaveMeta}` | `record_grupo_${ClaveMeta}`, FichaVisual>;
  for (const m of CLAVES_META) {
    out[`meta_mes_${m}`] = { ...escudo, metal: m === "total" ? "oro" : "plata" };
    out[`record_grupo_${m}`] = { ...cumbre, metal: "oro" };
  }
  return out;
}

const MES_CORTO = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];

const esLogro = (clave: ClaveInsignia): clave is ClaveDeLogro => (CLAVES_DE_LOGRO as readonly string[]).includes(clave);

const km1 = (n: number) => String(n).replace(".", ",");

/** Posición (0 = primer escalón, 1 = el último) de `valor` en la escalera `hitos`. */
function escalonDe(hitos: readonly number[], valor: number): number {
  const i = hitos.indexOf(valor);
  return hitos.length <= 1 || i < 0 ? 1 : i / (hitos.length - 1);
}

/**
 * El `detalle` del dibujo de un LOGRO a partir del `periodo` que guarda la
 * base: la cifra grande, el rótulo, el deporte (si lo tiene), el escalón (0-1,
 * de él sale el metal) y el propio periodo (de él sale el nombre).
 */
function detalleDeLogro(clave: ClaveDeLogro, periodo: string): DetalleDeInsignia | undefined {
  const L = PARAMETROS_GRUPO_SOCIAL.logros;
  const t = periodo.split("-");
  const n = Number(t[1]);
  const base = (numero: string, rotulo: string, escalon: number, extra: Record<string, number | string> = {}): DetalleDeInsignia => ({
    numero,
    rotulo,
    escalon,
    periodo,
    ...extra,
  });
  switch (clave) {
    case "salida_larga": {
      const d = t[0] as DeporteDeHito;
      const hitos = L.salidaLargaSegundos[d];
      return hitos && n > 0 ? base(km1(n / 3600), "HORAS", escalonDe(hitos, n), { deporte: d }) : undefined;
    }
    case "gran_fondo":
      return base(String(L.granFondo.distanciaM / 1000), `KM · ${L.granFondo.desnivelM} M`, 1, { deporte: "ciclismo" });
    case "brick":
      return Number(periodo) > 0 ? base(String(Number(periodo)), "BRICK", escalonDe(L.brick, Number(periodo))) : undefined;
    case "triatleta":
      return Number(periodo) > 0 ? base(String(Number(periodo)), "SEMANAS", escalonDe(L.triatleta, Number(periodo))) : undefined;
    case "aniversario":
      return Number(periodo) > 0
        ? base(String(Number(periodo)), Number(periodo) === 1 ? "AÑO" : "AÑOS", escalonDe(L.aniversarioAnios, Number(periodo)))
        : undefined;
    case "sesiones":
      return Number(periodo) > 0 ? base(String(Number(periodo)), "SESIONES", escalonDe(L.sesiones, Number(periodo))) : undefined;
    case "horario":
      return (t[0] === "alba" || t[0] === "noche") && n > 0
        ? base(String(n), t[0] === "alba" ? "ALBA" : "NOCHE", escalonDe(L[t[0]], n), { icono: t[0] === "alba" ? "sol" : "luna" })
        : undefined;
    case "racha_dias":
      return Number(t[0]) > 0 ? base(t[0]!, "DÍAS", escalonDe(L.rachaDias, Number(t[0]))) : undefined;
    case "animador":
      return (t[0] === "aplausos" || t[0] === "comentarios") && n > 0
        ? base(String(n), t[0] === "aplausos" ? "APLAUSOS" : "COMENT.", escalonDe(t[0] === "aplausos" ? L.aplausos : L.comentarios, n))
        : undefined;
    case "km_anio": {
      const d = t[0] as DeporteDeHito;
      return L.kmAnio[d] && n > 0
        ? base(n.toLocaleString("es-ES"), `KM ${t[2] ?? ""}`.trim(), escalonDe(L.kmAnio[d], n), { deporte: d })
        : undefined;
    }
    case "desnivel_mes": {
      const d = t[0] as "carrera" | "ciclismo";
      return L.desnivelMes[d] && n > 0 ? base(String(n), "M", escalonDe(L.desnivelMes[d], n), { deporte: d, metros: n, mes: 1 }) : undefined;
    }
  }
}

/** Lo que imprime la escena genérica de un logro («emblema»). */
export interface Emblema {
  numero: string;
  rotulo: string;
  /** El disco del deporte (la fuerza, con el azul del entrenador). */
  deporte: DeporteDeHito | "fuerza" | null;
  icono: "sol" | "luna" | null;
  /** 0-1: dónde está en su escalera (de él sale el metal). */
  escalon: number;
}

export function emblemaDe(detalle: DetalleDeInsignia | undefined): Emblema {
  const d = detalle?.deporte;
  const e = Number(detalle?.escalon);
  return {
    numero: typeof detalle?.numero === "string" ? detalle.numero : "",
    rotulo: typeof detalle?.rotulo === "string" ? detalle.rotulo : "",
    deporte: d === "natacion" || d === "carrera" || d === "ciclismo" || d === "fuerza" ? d : null,
    icono: detalle?.icono === "sol" || detalle?.icono === "luna" ? detalle.icono : null,
    escalon: Number.isFinite(e) ? e : 1,
  };
}

/**
 * El metal de una insignia ganada. Casi todas llevan el suyo fijo
 * (`FICHAS`); las que tienen escalera de hitos lo suben con el hito, para que
 * se vea cuál es cuál sin leerlo:
 *  · Dorsal de NATACIÓN (1 a 10 km): 1-3 km cobre · 4-6 km plata · 7-10 km oro.
 *  · Desnivel: 500 m cobre · 1000 m plata · 2000 m y más oro.
 * El dorsal de carrera y bici y las demás conservan su metal.
 */
export function metalDeInsignia(clave: ClaveInsignia, detalle?: DetalleDeInsignia): Exclude<Metal, "mate"> {
  const m = Number(detalle?.metros);
  if (clave === "primera_distancia" && detalle?.deporte === "natacion" && Number.isFinite(m) && m > 0) {
    return m <= 3000 ? "cobre" : m <= 6000 ? "plata" : "oro";
  }
  if ((esLogro(clave) || clave === "desnivel") && detalle && Number.isFinite(Number(detalle.escalon))) {
    const e = Number(detalle.escalon);
    return e < 0.3 ? "cobre" : e < 0.7 ? "plata" : "oro";
  }
  if (clave === "desnivel" && Number.isFinite(m) && m > 0) {
    return m < 1000 ? "cobre" : m < 2000 ? "plata" : "oro";
  }
  return FICHAS[clave].metal;
}

/** El desnivel que imprime la insignia: deporte y metros de D+ (`null` si no llega). */
export interface DesnivelImpreso {
  deporte: DeporteConDesnivel | null;
  metros: number | null;
  /** «Desnivel del mes»: la escena añade «AL MES». */
  mes: boolean;
}

export function desnivelDe(detalle: DetalleDeInsignia | undefined): DesnivelImpreso {
  const m = Number(detalle?.metros);
  const d = detalle?.deporte;
  return {
    deporte: d === "carrera" || d === "ciclismo" ? d : null,
    metros: Number.isFinite(m) && m > 0 ? Math.round(m) : null,
    mes: detalle?.mes === 1,
  };
}

export interface Dorsal {
  deporte: DeporteDeHito | null;
  /** La cifra del dorsal: «2», «21,1», «160»; `null` si no llega distancia. */
  km: string | null;
}

const DEPORTES: readonly DeporteDeHito[] = ["natacion", "carrera", "ciclismo"];

const esDeporte = (x: unknown): x is DeporteDeHito => typeof x === "string" && (DEPORTES as readonly string[]).includes(x);

/** Metros → «21,1» (coma decimal, una cifra como mucho): la cifra impresa en el dorsal. */
export function kmDeMetros(metros: number): string {
  const k = Math.round(metros / 100) / 10;
  return Number.isInteger(k) ? String(k) : String(k).replace(".", ",");
}

/** El dorsal de una «primera distancia» a partir de su `detalle` ({ deporte, metros }). */
export function dorsalDe(detalle: DetalleDeInsignia | undefined): Dorsal {
  const m = Number(detalle?.metros);
  return {
    deporte: esDeporte(detalle?.deporte) ? detalle.deporte : null,
    km: Number.isFinite(m) && m > 0 ? kmDeMetros(m) : null,
  };
}

/**
 * El `periodo` que guarda la base → el `detalle` del dibujo. Solo la «primera
 * distancia» lleva algo que pintar: «carrera-21097» → { deporte: "carrera",
 * metros: 21097 }. Lo demás (y un periodo sin esa forma) no lleva detalle.
 */
export function detalleDeInsignia(clave: ClaveInsignia, periodo: string | null | undefined): DetalleDeInsignia | undefined {
  if (periodo && esLogro(clave)) return detalleDeLogro(clave, periodo);
  const meta = metaDeInsignia(clave);
  if (meta) {
    // «2026-11» → el emblema «NOV» con «META»/«RÉCORD» y el disco del deporte (el Total, la estrella).
    const mes = periodo && /^\d{4}-(\d{2})$/.exec(periodo);
    return {
      numero: mes ? (MES_CORTO[Number(mes[1]) - 1] ?? "") : "",
      rotulo: meta.tipo === "meta" ? "META" : "RÉCORD",
      escalon: 1,
      ...(meta.meta === "total" ? {} : { deporte: meta.meta }),
    };
  }
  if (clave === "mes_record" && periodo && deporteDeMesRecord(periodo)) return { periodo, deporte: deporteDeMesRecord(periodo)! };
  if ((clave !== "primera_distancia" && clave !== "desnivel") || !periodo) return undefined;
  const m = /^([a-z]+)-(\d+)$/.exec(periodo);
  if (!m || !esDeporte(m[1])) return undefined;
  if (clave === "desnivel" && m[1] === "natacion") return undefined; // en el agua no se sube
  const metros = Number(m[2]);
  return metros > 0 ? { deporte: m[1], metros } : undefined;
}

/** El nombre de la insignia, el del catálogo del grupo: «8 semanas seguidas», «Primeros 21,1 km corriendo». */
export function nombreDeInsignia(clave: ClaveInsignia, detalle?: DetalleDeInsignia): string {
  if ((esLogro(clave) || clave === "mes_record") && typeof detalle?.periodo === "string") return tituloDeInsignia(clave, detalle.periodo);
  const { deporte } = dorsalDe(detalle);
  const metros = Number(detalle?.metros);
  if (clave === "desnivel") {
    const d = desnivelDe(detalle);
    return tituloDeInsignia(clave, d.deporte && d.metros ? periodoDeDesnivel(d.deporte, d.metros) : "");
  }
  const periodo = deporte && metros > 0 ? periodoDeDistancia(deporte, metros) : "";
  return tituloDeInsignia(clave, periodo);
}

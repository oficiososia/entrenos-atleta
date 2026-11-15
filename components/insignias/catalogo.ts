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
  nivelDeInsignia,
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
  // Rachas: el metal es el de su peldaño (`nivelDeInsignia`); estos, los de respaldo.
  racha_4: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "cobre", campo: "noche" },
  racha_8: { forma: "disco", caja: { x: 20, y: 16, w: 80, h: 80 }, metal: "plata", campo: "noche" },
  racha_12: { forma: "disco", caja: { x: 23, y: 15, w: 74, h: 74 }, metal: "plata", campo: "noche" },
  racha_16: { forma: "disco", caja: { x: 23, y: 15, w: 74, h: 74 }, metal: "oro", campo: "noche" },
  racha_26: { forma: "disco", caja: { x: 25, y: 16, w: 70, h: 70 }, metal: "platino", campo: "noche" },
  racha_52: { forma: "disco", caja: { x: 25, y: 16, w: 70, h: 70 }, metal: "aurora", campo: "noche" },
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

/**
 * El `detalle` del dibujo de un LOGRO a partir del `periodo` que guarda la
 * base: la cifra grande, el rótulo, el deporte (si lo tiene) y el propio
 * periodo (de él salen el nombre y el nivel, `nivelDeInsignia`).
 */
function detalleDeLogro(clave: ClaveDeLogro, periodo: string): DetalleDeInsignia | undefined {
  const L = PARAMETROS_GRUPO_SOCIAL.logros;
  const t = periodo.split("-");
  const n = Number(t[1]);
  const base = (numero: string, rotulo: string, extra: Record<string, number | string> = {}): DetalleDeInsignia => ({
    numero,
    rotulo,
    periodo,
    ...extra,
  });
  switch (clave) {
    case "salida_larga": {
      const d = t[0] as DeporteDeHito;
      return L.salidaLargaSegundos[d] && n > 0 ? base(km1(n / 3600), "HORAS", { deporte: d }) : undefined;
    }
    case "gran_fondo": {
      // «ciclismo» (antes del 15-nov) = el peldaño de 100 km; «ciclismo-130» = el de 130.
      const km = n > 0 ? n : 100;
      const g = L.granFondo.find((x) => x.distanciaM === km * 1000);
      return base(String(km), g ? `KM · ${g.desnivelM} M` : "KM", { deporte: "ciclismo" });
    }
    case "brick":
      return Number(periodo) > 0 ? base(String(Number(periodo)), "BRICK") : undefined;
    case "triatleta":
      return Number(periodo) > 0 ? base(String(Number(periodo)), "SEMANAS") : undefined;
    case "aniversario":
      return Number(periodo) > 0 ? base(String(Number(periodo)), Number(periodo) === 1 ? "AÑO" : "AÑOS") : undefined;
    case "sesiones":
      return Number(periodo) > 0 ? base(String(Number(periodo)), "SESIONES") : undefined;
    case "horario":
      return (t[0] === "alba" || t[0] === "noche") && n > 0
        ? base(String(n), t[0] === "alba" ? "ALBA" : "NOCHE", { icono: t[0] === "alba" ? "sol" : "luna" })
        : undefined;
    case "racha_dias":
      return Number(t[0]) > 0 ? base(t[0]!, "DÍAS") : undefined;
    case "animador":
      return (t[0] === "aplausos" || t[0] === "comentarios") && n > 0 ? base(String(n), t[0] === "aplausos" ? "APLAUSOS" : "COMENT.") : undefined;
    case "km_anio": {
      const d = t[0] as DeporteDeHito;
      return L.kmAnio[d] && n > 0 ? base(n.toLocaleString("es-ES"), `KM ${t[2] ?? ""}`.trim(), { deporte: d }) : undefined;
    }
    case "desnivel_mes": {
      const d = t[0] as "carrera" | "ciclismo";
      return L.desnivelMes[d] && n > 0 ? base(String(n), "M", { deporte: d, metros: n, mes: 1 }) : undefined;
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
}

export function emblemaDe(detalle: DetalleDeInsignia | undefined): Emblema {
  const d = detalle?.deporte;
  return {
    numero: typeof detalle?.numero === "string" ? detalle.numero : "",
    rotulo: typeof detalle?.rotulo === "string" ? detalle.rotulo : "",
    deporte: d === "natacion" || d === "carrera" || d === "ciclismo" || d === "fuerza" ? d : null,
    icono: detalle?.icono === "sol" || detalle?.icono === "luna" ? detalle.icono : null,
  };
}

/**
 * El metal de una insignia ganada: el de su NIVEL en la escalera
 * (`nivelDeInsignia`, `lib/grupo-social/insignias.ts`): cobre · plata · oro ·
 * platino · aurora, para que se vea en qué peldaño está sin leerlo. «Meta del
 * mes» y «Récord del grupo» suben con las `veces` que se tienen. Las que no
 * tienen escalera («La vuelta», «Mes récord»), o sin datos para saberlo,
 * llevan el suyo fijo (`FICHAS`).
 */
export function metalDeInsignia(clave: ClaveInsignia, detalle?: DetalleDeInsignia, veces?: number): Exclude<Metal, "mate"> {
  const periodo = periodoDelDetalle(clave, detalle);
  return (periodo !== null ? nivelDeInsignia(clave, periodo, veces) : null) ?? FICHAS[clave].metal;
}

/** El periodo de la base a partir del detalle del dibujo (el de `detalleDeInsignia`, o deporte + metros a mano). */
function periodoDelDetalle(clave: ClaveInsignia, detalle?: DetalleDeInsignia): string | null {
  if (typeof detalle?.periodo === "string") return detalle.periodo;
  const m = Number(detalle?.metros);
  const d = detalle?.deporte;
  if ((clave === "primera_distancia" || clave === "desnivel") && typeof d === "string" && Number.isFinite(m) && m > 0) return `${d}-${m}`;
  // Las rachas llevan el nivel en la clave; las metas del mes, en las veces.
  return /^racha_\d+$/.test(clave) || metaDeInsignia(clave) ? "" : null;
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
      ...(periodo ? { periodo } : {}),
      ...(meta.meta === "total" ? {} : { deporte: meta.meta }),
    };
  }
  if (clave === "mes_record" && periodo && deporteDeMesRecord(periodo)) return { periodo, deporte: deporteDeMesRecord(periodo)! };
  if (!periodo) return undefined;
  // Las demás llevan su periodo: de él salen el nombre y el nivel.
  if (clave !== "primera_distancia" && clave !== "desnivel") return { periodo };
  const m = /^([a-z]+)-(\d+)$/.exec(periodo);
  if (!m || !esDeporte(m[1])) return undefined;
  if (clave === "desnivel" && m[1] === "natacion") return undefined; // en el agua no se sube
  const metros = Number(m[2]);
  return metros > 0 ? { deporte: m[1], metros, periodo } : undefined;
}

/** El nombre de la insignia, el del catálogo del grupo: «8 semanas seguidas», «Primeros 21,1 km corriendo». */
export function nombreDeInsignia(clave: ClaveInsignia, detalle?: DetalleDeInsignia): string {
  if (typeof detalle?.periodo === "string") return tituloDeInsignia(clave, detalle.periodo);
  const { deporte } = dorsalDe(detalle);
  const metros = Number(detalle?.metros);
  if (clave === "desnivel") {
    const d = desnivelDe(detalle);
    return tituloDeInsignia(clave, d.deporte && d.metros ? periodoDeDesnivel(d.deporte, d.metros) : "");
  }
  const periodo = deporte && metros > 0 ? periodoDeDistancia(deporte, metros) : "";
  return tituloDeInsignia(clave, periodo);
}

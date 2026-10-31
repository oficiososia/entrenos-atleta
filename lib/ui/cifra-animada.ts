/**
 * El CONTEO de una cifra ya formateada: las reglas puras. Lo aplica
 * `CifraAnimada` (`components/ui/cifra-animada.tsx`), que usan la cifra clave
 * (`components/ui/cifra-clave.tsx`: CTL · ATL · TSB de Hoy, el detalle de una
 * actividad, el resumen de la semana), «Esta semana» de Hoy
 * (`components/hoy/panel-semana.tsx`), la leyenda de la PMC y el total del
 * tiempo en zonas.
 *
 * La cifra llega YA ESCRITA («184», «63,5», «28.741», «3:03», «+3», «−4») por
 * los formateadores de siempre (`lib/format.ts`, `lib/actividades/format.ts`,
 * `horasMinutos`…), muchas veces desde un componente de servidor, que no puede
 * pasarle una función. Por eso aquí no se recalcula nada: se LEE su forma
 * (decimales, coma o punto, millar, h:mm, signo) y los pasos intermedios se
 * escriben con esa misma forma —el millar y la coma, con `formatNumber`, el
 * de siempre—. El último paso es SIEMPRE el texto original, tal cual.
 */
import { formatNumber } from "@/lib/format";

/** Lo que dura un conteo, en ms. */
export const DURACION_DEL_CONTEO_MS = 400;

export interface FormaDeCifra {
  /** El valor con signo, en la unidad más pequeña que se escribe (minutos de «3:03»). */
  valor: number;
  /** 1 = número suelto; 2 = «3:03»; 3 = «1:02:03». */
  partes: number;
  decimales: number;
  /** «es»: coma decimal y millar de `es-ES` (`formatNumber`); «en»: punto decimal (`toFixed`). */
  estilo: "es" | "en";
  /** Lleva «+» delante cuando es positivo («+3» del TSB). */
  mas: boolean;
  /** El menos que usa («−» tipográfico o «-»). */
  menos: string;
  /** Lo que va delante y no es signo («≈», «~»). */
  prefijo: string;
}

const CIFRA = /^([≈~]?)([+\-−]?)(\d[\d.,:]*)$/;

/**
 * Lee la forma de una cifra. `null` si no es un número que se pueda contar
 * («—», «12a», un texto).
 */
export function leerCifra(texto: string): FormaDeCifra | null {
  const m = CIFRA.exec(texto.trim());
  if (!m) return null;
  const [, prefijo, signo, cuerpo] = m;
  const negativo = signo === "-" || signo === "−";

  if (cuerpo.includes(":")) {
    const trozos = cuerpo.split(":");
    if (trozos.some((t) => !/^\d+$/.test(t))) return null;
    // Los de detrás del primero van siempre a dos cifras («3:03», «1:02:03»).
    if (trozos.slice(1).some((t) => t.length !== 2)) return null;
    const valor = trozos.reduce((acc, t) => acc * 60 + Number(t), 0);
    return {
      valor: negativo ? -valor : valor,
      partes: trozos.length,
      decimales: 0,
      estilo: "es",
      mas: signo === "+",
      menos: signo === "-" ? "-" : "−",
      prefijo,
    };
  }

  let estilo: FormaDeCifra["estilo"];
  let entero: string;
  let fraccion = "";
  if (cuerpo.includes(",")) {
    // Castellano: «28.741,5».
    const [e, f, ...resto] = cuerpo.split(",");
    if (resto.length > 0) return null;
    estilo = "es";
    entero = e;
    fraccion = f;
    if (!/^\d{1,3}(\.\d{3})*$/.test(entero) && !/^\d+$/.test(entero)) return null;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cuerpo)) {
    // Millar de `es-ES` sin decimales: «28.741».
    estilo = "es";
    entero = cuerpo;
  } else if (/^\d+\.\d+$/.test(cuerpo)) {
    // Punto decimal (`toFixed`): la leyenda de la PMC, «45.3».
    estilo = "en";
    const [e, f] = cuerpo.split(".");
    entero = e;
    fraccion = f;
  } else if (/^\d+$/.test(cuerpo)) {
    estilo = "es";
    entero = cuerpo;
  } else {
    return null;
  }
  if (fraccion !== "" && !/^\d+$/.test(fraccion)) return null;

  const valor = Number(`${entero.replace(/\./g, "")}.${fraccion || "0"}`);
  if (!Number.isFinite(valor)) return null;
  // Un entero de 5+ cifras sin punto de millar no salió de `formatNumber`
  // (`String(n)`): se escribe igual, sin millar.
  if (estilo === "es" && fraccion === "" && !entero.includes(".") && entero.length >= 5) estilo = "en";
  return {
    valor: negativo ? -valor : valor,
    partes: 1,
    decimales: fraccion.length,
    estilo,
    mas: signo === "+",
    menos: signo === "-" ? "-" : "−",
    prefijo,
  };
}

/** Escribe `valor` con la forma `forma`. El cero va sin signo («0», como el TSB). */
export function escribirCifra(valor: number, forma: FormaDeCifra): string {
  const factor = 10 ** forma.decimales;
  const redondo = forma.partes > 1 ? Math.round(valor) : Math.round(valor * factor) / factor;
  const abs = Math.abs(redondo);
  let cuerpo: string;
  if (forma.partes > 1) {
    const trozos: number[] = [];
    let resto = abs;
    for (let i = 0; i < forma.partes - 1; i++) {
      trozos.unshift(resto % 60);
      resto = Math.floor(resto / 60);
    }
    cuerpo = [String(resto), ...trozos.map((t) => String(t).padStart(2, "0"))].join(":");
  } else if (forma.estilo === "es") {
    cuerpo = formatNumber(abs, forma.decimales);
  } else {
    cuerpo = abs.toFixed(forma.decimales);
  }
  const signo = redondo > 0 ? (forma.mas ? "+" : "") : redondo < 0 ? forma.menos : "";
  return `${forma.prefijo}${signo}${cuerpo}`;
}

/**
 * ¿Se puede contar de la cifra `anterior` a la `nueva`? Solo si se escriben
 * igual (mismas partes): de «3:03» a «4:10» sí; de «3:03» a «45,2», no —ahí se
 * cuenta desde cero—.
 */
export function mismaForma(anterior: FormaDeCifra, nueva: FormaDeCifra): boolean {
  return anterior.partes === nueva.partes;
}

/** La curva del conteo: sale rápido y frena al llegar (`ease-out` cúbica). */
export function suavizar(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/* ─────────────────────────────────────── Un texto con varias cifras dentro */

/** Un trozo de un texto: o letra que se queda («h», « de »), o una cifra que cuenta. */
export type TrozoDeTexto = { literal: string } | { cifra: FormaDeCifra };

const CIFRA_EN_TEXTO = /[≈~]?[+\-−]?\d[\d.,:]*\d|[≈~]?[+\-−]?\d/g;

/**
 * Parte un texto ya escrito en letra y cifras: «12h 3min» → 12 · «h » · 3 ·
 * «min». Una cifra que no se sabe leer se queda como letra, y un ritmo
 * también. Un signo pegado a una letra («a-3») no es signo: solo lo es al
 * principio o tras un espacio.
 */
export function trocearTexto(texto: string): TrozoDeTexto[] {
  const trozos: TrozoDeTexto[] = [];
  let i = 0;
  for (const m of texto.matchAll(CIFRA_EN_TEXTO)) {
    let crudo = m[0];
    let inicio = m.index ?? 0;
    // «a-3»: el «-» es un guion, no un signo.
    if (/^[+\-−]/.test(crudo) && inicio > 0 && !/\s/.test(texto[inicio - 1])) {
      crudo = crudo.slice(1);
      inicio += 1;
    }
    // Un ritmo («4:59/km», «1:50/100m») no se cuenta: ni el número de antes
    // de la barra ni el de después.
    const fin = inicio + crudo.length;
    if (texto[fin] === "/" || texto[inicio - 1] === "/") continue;
    const forma = leerCifra(crudo);
    if (!forma) continue;
    if (inicio > i) trozos.push({ literal: texto.slice(i, inicio) });
    trozos.push({ cifra: forma });
    i = fin;
  }
  if (i < texto.length) trozos.push({ literal: texto.slice(i) });
  return trozos;
}

/** Los valores de las cifras de un texto troceado, en orden. */
export function valoresDe(trozos: readonly TrozoDeTexto[]): number[] {
  return trozos.flatMap((t) => ("cifra" in t ? [t.cifra.valor] : []));
}

/**
 * ¿Se puede contar del texto `anterior` al `nuevo` cifra a cifra? Solo si
 * tienen la misma letra en el mismo sitio y cada cifra se escribe igual: de
 * «2h 9min» a «3h 1min» sí; de «45 min» a «1h 2min», no —se cuenta desde 0—.
 */
export function mismaEstructura(anterior: readonly TrozoDeTexto[], nuevo: readonly TrozoDeTexto[]): boolean {
  if (anterior.length !== nuevo.length) return false;
  return anterior.every((a, i) => {
    const b = nuevo[i];
    if ("literal" in a) return "literal" in b && a.literal === b.literal;
    return "cifra" in b && mismaForma(a.cifra, b.cifra);
  });
}

/**
 * El texto del conteo en el instante `t` (0..1): cada cifra va de su valor en
 * `desde` (en orden) al suyo. En `t >= 1` devuelve el texto final EXACTO
 * (`final`), no una reescritura.
 */
export function textoDelConteo(
  desde: readonly number[],
  hasta: readonly TrozoDeTexto[],
  final: string,
  t: number,
): string {
  if (t >= 1) return final;
  const k = suavizar(t);
  let n = 0;
  return hasta
    .map((trozo) => {
      if ("literal" in trozo) return trozo.literal;
      const origen = desde[n++] ?? 0;
      return escribirCifra(origen + (trozo.cifra.valor - origen) * k, trozo.cifra);
    })
    .join("");
}

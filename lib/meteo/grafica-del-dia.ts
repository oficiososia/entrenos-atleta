/**
 * LAS HORAS DEL DÍA, YA MASTICADAS — lo que pintan la gráfica de la vista
 * completa del tiempo desde 768 px (`components/meteo/grafica-del-tiempo.tsx`)
 * y su tabla hora a hora del móvil (`components/meteo/horas-del-dia.tsx`): las 24
 * franjas del día (23 o 25 los días de cambio de hora) con su temperatura
 * (curva), su lluvia (barras de mm; el % en la lectura), su viento (flecha de
 * dirección y rachas), la noche sombreada, el amanecer y el atardecer, el
 * «ahora» si es hoy y las bandas de la mejor hora de cada sesión. Cada hora
 * lleva además lo que la pinta: si es seca, de noche, ya pasada, con viento
 * fuerte (`VIENTO_RELEVANTE`) o dentro de una banda de la mejor hora.
 *
 * Todas las posiciones van en FRANJAS desde el inicio del día (3,5 = a mitad
 * de la cuarta), para que la gráfica las pase a su ancho. La pantalla solo
 * pinta: no sabe del proveedor (consume `FranjaHoraria` y `LuzDelDia`).
 *
 * PURO, con su test al lado.
 */
import { cardinalDe } from "./cardinal";
import { horaEnMadrid, posicionEnLasFranjas, type LuzDelDia } from "./luz-del-dia";
import type { MejorHora } from "./mejor-hora";
import type { FranjaHoraria } from "./prevision-del-dia";
import { iconoDe, VIENTO_RELEVANTE, type IconoDelTiempo } from "./tiempo-de-la-sesion";
import { esSeca } from "./ventanas-secas";

/** La escala de la lluvia no baja de aquí (mm por hora): 0,3 mm no puede llenar la gráfica. */
export const LLUVIA_MINIMA_DE_ESCALA_MM = 2;

export interface HoraDeLaGrafica {
  clave: string;
  horaLocal: number;
  temperaturaC: number;
  lluviaMm: number | null;
  probLluviaPct: number | null;
  /** La franja no es seca (la regla de `ventanas-secas.ts`). */
  llueve: boolean;
  /** La franja es seca (la raya fina de lo seco); sin dato, ni seca ni lluviosa. */
  seca: boolean;
  /** Su punto medio cae de noche (entre el atardecer y el amanecer). */
  noche: boolean;
  /** Hoy, la franja ya ha terminado. */
  pasada: boolean;
  vientoKmh: number;
  rachaKmh: number | null;
  /** Hacia dónde VA el viento, en grados (la flecha): de donde viene + 180. */
  flechaGrados: number;
  /** «noroeste» (de dónde viene). */
  cardinal: string;
  /** Pasa `VIENTO_RELEVANTE` (la media o la racha): se resalta. */
  vientoFuerte: boolean;
  icono: IconoDelTiempo | null;
  /** La franja cae en la banda de la mejor hora de alguna sesión (la primera que la cubra). */
  banda: MejorHora["estado"] | null;
}

export interface GraficaDelDia {
  horas: HoraDeLaGrafica[];
  /** Tramos de noche, en franjas. */
  noche: { desde: number; hasta: number }[];
  marcasDeLuz: { tipo: "amanecer" | "atardecer"; posicion: number; hora: string }[];
  /** El «ahora», en franjas, si es hoy. */
  ahora: number | null;
  bandas: { desde: number; hasta: number; estado: MejorHora["estado"]; titulo: string }[];
  temperatura: { min: number; max: number; iMin: number; iMax: number };
  /** El tope de la escala de la lluvia (mm). */
  lluviaTopeMm: number;
  /** La descripción con los datos clave, para el `aria-label` de la gráfica. */
  descripcion: string;
}

const redondea = (x: number) => Math.round(x);

export function graficaDelDia(
  franjas: readonly FranjaHoraria[],
  luz: LuzDelDia | null,
  ahoraIso: string | null,
  mejores: readonly MejorHora[] = [],
): GraficaDelDia | null {
  const n = franjas.length;
  if (n === 0) return null;

  const marcasDeLuz: GraficaDelDia["marcasDeLuz"] = [];
  const noche: GraficaDelDia["noche"] = [];
  if (luz) {
    const am = posicionEnLasFranjas(luz.amanecerUtc, franjas);
    const at = posicionEnLasFranjas(luz.atardecerUtc, franjas);
    if (am != null) {
      marcasDeLuz.push({ tipo: "amanecer", posicion: am, hora: horaEnMadrid(luz.amanecerUtc) });
      noche.push({ desde: 0, hasta: am });
    }
    if (at != null) {
      marcasDeLuz.push({ tipo: "atardecer", posicion: at, hora: horaEnMadrid(luz.atardecerUtc) });
      noche.push({ desde: at, hasta: n });
    }
  } else {
    // Sin amanecer/atardecer, la noche por `deDia` del proveedor, franja a franja.
    franjas.forEach((f, i) => {
      if (f.deDia !== false) return;
      const ultimo = noche.at(-1);
      if (ultimo && ultimo.hasta === i) ultimo.hasta = i + 1;
      else noche.push({ desde: i, hasta: i + 1 });
    });
  }

  const bandas: GraficaDelDia["bandas"] = [];
  for (const m of mejores) {
    if (!m.desdeUtc || !m.hastaUtc) continue;
    const desde = posicionEnLasFranjas(m.desdeUtc, franjas);
    const hasta = posicionEnLasFranjas(m.hastaUtc, franjas);
    if (desde != null && hasta != null) bandas.push({ desde, hasta, estado: m.estado, titulo: m.titulo });
  }

  const ahora = ahoraIso ? posicionEnLasFranjas(ahoraIso, franjas) : null;
  const cubre = (t: { desde: number; hasta: number }, i: number) => t.desde < i + 1 && t.hasta > i;
  const horas = franjas.map((f, i): HoraDeLaGrafica => {
    const seca = esSeca(f);
    return {
      clave: f.inicioUtc,
      horaLocal: f.horaLocal,
      temperaturaC: f.temperaturaC,
      lluviaMm: f.lluviaMm,
      probLluviaPct: f.probLluviaPct,
      llueve: seca === false,
      seca: seca === true,
      noche: noche.some((t) => t.desde <= i + 0.5 && t.hasta >= i + 0.5),
      pasada: ahora != null && i + 1 <= ahora,
      vientoKmh: f.vientoKmh,
      rachaKmh: f.rachaKmh,
      flechaGrados: (f.vientoDirGrados + 180) % 360,
      cardinal: cardinalDe(f.vientoDirGrados),
      vientoFuerte: f.vientoKmh >= VIENTO_RELEVANTE.kmh || (f.rachaKmh ?? 0) >= VIENTO_RELEVANTE.rachaKmh,
      icono: iconoDe(f.codigoTiempo, f.deDia),
      banda: bandas.find((b) => cubre(b, i))?.estado ?? null,
    };
  });

  let iMin = 0;
  let iMax = 0;
  horas.forEach((h, i) => {
    if (h.temperaturaC < horas[iMin].temperaturaC) iMin = i;
    if (h.temperaturaC > horas[iMax].temperaturaC) iMax = i;
  });
  const lluvias = horas.map((h) => h.lluviaMm ?? 0);

  // La descripción: lo que se ve, en una frase por serie.
  const llueven = horas.filter((h) => h.llueve);
  const peorLluvia = llueven.reduce<HoraDeLaGrafica | null>(
    (a, h) => (a == null || (h.probLluviaPct ?? 0) > (a.probLluviaPct ?? 0) ? h : a),
    null,
  );
  const masViento = horas.reduce((a, h) => ((h.rachaKmh ?? h.vientoKmh) > (a.rachaKmh ?? a.vientoKmh) ? h : a));
  const totalMm = lluvias.reduce((s, x) => s + x, 0);
  const partes = [
    `Temperatura de ${redondea(horas[iMin].temperaturaC)} a ${redondea(horas[iMax].temperaturaC)} grados, máxima a las ${horas[iMax].horaLocal}`,
    peorLluvia
      ? `lluvia hasta ${redondea(peorLluvia.probLluviaPct ?? 0)} % a las ${peorLluvia.horaLocal}, ${totalMm.toLocaleString("es-ES", { maximumFractionDigits: 1 })} mm en el día`
      : "sin lluvia",
    `viento hasta ${redondea(masViento.vientoKmh)} km/h del ${masViento.cardinal}${masViento.rachaKmh != null ? `, rachas de ${redondea(masViento.rachaKmh)}` : ""}`,
    ...marcasDeLuz.map((m) => `${m.tipo === "amanecer" ? "amanece" : "anochece"} a las ${m.hora}`),
  ];

  return {
    horas,
    noche,
    marcasDeLuz,
    ahora,
    bandas,
    temperatura: { min: horas[iMin].temperaturaC, max: horas[iMax].temperaturaC, iMin, iMax },
    lluviaTopeMm: Math.max(LLUVIA_MINIMA_DE_ESCALA_MM, ...lluvias),
    descripcion: `${partes.join("; ")}.`,
  };
}

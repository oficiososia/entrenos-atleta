/**
 * EL CALOR (WBGT) DE UN DÍA PARA CORRER — la fila de la vista completa del
 * tiempo (`/tiempo/[fecha]`). El WBGT de cada franja lo calcula `wbgt.ts`
 * (Liljegren) al leer la previsión (`FranjaHoraria.wbgt`); aquí solo se decide
 * si se enseña y cómo.
 *
 * Que no ocupe sitio cuando no aporta: la fila sale SOLO si alguna hora útil
 * (6-22; hoy, las que quedan) pasa el umbral del aviso de calor de «Hoy»
 * (`PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.wbgtOptimoMax`, el techo del rango
 * óptimo de Mantzios 2022: mismo umbral, mismo sitio). Con humedad baja el
 * propio `wbgt.ts` marca confianza baja; se arrastra tal cual.
 *
 * PURO, con su test al lado.
 */
import { PARAMETROS_AJUSTE_CALOR_POR_DEFECTO } from "./ajuste-ritmo";
import type { FranjaHoraria } from "./prevision-del-dia";
import { franjasUtiles } from "./ventanas-secas";

export interface HoraDeCalor {
  clave: string;
  /** «14». */
  hora: string;
  /** «18,4». */
  wbgt: string;
  /** Pasa el umbral del aviso de calor. */
  aviso: boolean;
  confianzaBaja: boolean;
}

export interface CalorDelDia {
  horas: HoraDeCalor[];
  /**
   * Cuándo aprieta, en palabras y sin cifras técnicas (lo que lee el atleta en
   * la ficha «Calor» de la vista, encargo 6): «De 13 a 19» · «De 12 a 14 y de
   * 16 a 18». Los tramos de horas seguidas que pasan el umbral.
   */
  texto: string;
  /** Alguna hora con confianza baja (humedad < 30 % o sin radiación). */
  confianzaBaja: boolean;
  umbralC: number;
}

export function calorDelDia(
  franjas: readonly FranjaHoraria[],
  ahoraIso: string | null,
  umbralC: number = PARAMETROS_AJUSTE_CALOR_POR_DEFECTO.wbgtOptimoMax,
): CalorDelDia | null {
  const utiles = franjasUtiles(franjas, ahoraIso).filter((f) => f.wbgt != null);
  if (!utiles.some((f) => f.wbgt!.c > umbralC)) return null;
  const horas = utiles.map((f) => ({
    clave: f.inicioUtc,
    hora: String(f.horaLocal).padStart(2, "0"),
    wbgt: f.wbgt!.c.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    aviso: f.wbgt!.c > umbralC,
    confianzaBaja: f.wbgt!.confianzaBaja,
  }));
  const tramos: { desde: number; hasta: number }[] = [];
  for (const f of utiles) {
    if (!(f.wbgt!.c > umbralC)) continue;
    const ultimo = tramos.at(-1);
    if (ultimo && ultimo.hasta === f.horaLocal) ultimo.hasta = f.horaLocal + 1;
    else tramos.push({ desde: f.horaLocal, hasta: f.horaLocal + 1 });
  }
  const texto = tramos.map((t, i) => `${i === 0 ? "De" : "de"} ${t.desde} a ${t.hasta}`).join(" y ");
  return { horas, texto, confianzaBaja: horas.some((h) => h.confianzaBaja), umbralC };
}

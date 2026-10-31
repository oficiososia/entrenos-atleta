/**
 * LAS VENTANAS SECAS DE UN DÍA — los tramos de horas seguidas sin lluvia que
 * el atleta ve encima de la tira del tiempo («Seco de 7 a 11 y de 17 a 20»).
 * La app no elige la hora de salir: marca las secas y él decide.
 *
 * PURO (sin red ni fechas del sistema: el «ahora» entra por parámetro) y con
 * su test al lado. Lo llama `lib/meteo/tiempo-de-la-sesion.ts`.
 *
 * LA REGLA DE «SECO» ES NUESTRA, NO DE LITERATURA: por defecto una franja es
 * seca con probabilidad < 30 % Y lluvia < 0,2 mm. Son valores elegidos por
 * nosotros (2026-10-31) para no llamar «seca» a una hora en la que el modelo
 * ya ve chubascos; se cambian en `REGLA_SECO_POR_DEFECTO`, no en el código.
 *   · Sin probabilidad (`null`) decide solo la lluvia en mm.
 *   · Sin ninguno de los dos, la franja NO es seca: no se afirma lo que no se
 *     sabe. Si no se sabe de ninguna, la lectura es `sin-dato`, no «sin horas
 *     secas».
 */

export interface ReglaSeco {
  /** Probabilidad de lluvia por debajo de la cual (estricto) la franja puede ser seca. */
  probMaxPct: number;
  /** Lluvia en mm por debajo de la cual (estricto) la franja puede ser seca. */
  lluviaMaxMm: number;
  /** Primera hora útil (local, incluida). */
  desdeHora: number;
  /** Última hora útil (local, excluida): la última franja empieza una hora antes. */
  hastaHora: number;
  /** Horas seguidas mínimas para que un tramo cuente como ventana. */
  minHoras: number;
}

export const REGLA_SECO_POR_DEFECTO: ReglaSeco = {
  probMaxPct: 30,
  lluviaMaxMm: 0.2,
  desdeHora: 6,
  hastaHora: 22,
  minHoras: 1,
};

/** Lo mínimo de una franja que esto necesita (`FranjaHoraria` lo cumple). */
export interface FranjaParaSecar {
  /** Inicio, instante UTC ISO. */
  inicioUtc: string;
  /** Hora local de inicio (0–23). */
  horaLocal: number;
  probLluviaPct: number | null;
  lluviaMm: number | null;
}

/** `true` seca, `false` con lluvia, `null` no se sabe. */
export function esSeca(f: FranjaParaSecar, regla: ReglaSeco = REGLA_SECO_POR_DEFECTO): boolean | null {
  if (f.probLluviaPct == null && f.lluviaMm == null) return null;
  if (f.probLluviaPct != null && f.probLluviaPct >= regla.probMaxPct) return false;
  if (f.lluviaMm != null && f.lluviaMm >= regla.lluviaMaxMm) return false;
  return true;
}

/**
 * Las franjas que cuentan: las de horas útiles y, si se da `ahoraIso`, solo
 * las que aún no han terminado (a las 12:20 la de 12 a 13 sigue contando; la
 * de 7 a 8, no).
 */
export function franjasUtiles<T extends FranjaParaSecar>(
  franjas: readonly T[],
  ahoraIso: string | null,
  regla: ReglaSeco = REGLA_SECO_POR_DEFECTO,
): T[] {
  const ahora = ahoraIso ? Date.parse(ahoraIso) : null;
  return franjas.filter(
    (f) =>
      f.horaLocal >= regla.desdeHora &&
      f.horaLocal < regla.hastaHora &&
      (ahora === null || Date.parse(f.inicioUtc) + 3_600_000 > ahora),
  );
}

export interface Ventana {
  /** Hora local de inicio. */
  desde: number;
  /** Hora local de fin (la franja última + 1). */
  hasta: number;
}

export type LecturaSeca =
  /** No queda ninguna hora útil (hoy, ya de noche). */
  | { tipo: "sin-horas" }
  /** No se sabe de ninguna franja. */
  | { tipo: "sin-dato" }
  /** Todas secas. `resto` = es hoy y ya ha pasado parte del día. */
  | { tipo: "todo-seco"; resto: boolean }
  | { tipo: "ninguna" }
  | { tipo: "ventanas"; ventanas: Ventana[] };

/**
 * Las ventanas secas de las franjas del día. `ahoraIso` solo si el día es hoy
 * (`null` para un día que viene: cuentan todas sus horas útiles).
 */
export function ventanasSecas(
  franjas: readonly FranjaParaSecar[],
  ahoraIso: string | null,
  regla: ReglaSeco = REGLA_SECO_POR_DEFECTO,
): LecturaSeca {
  const utiles = franjasUtiles(franjas, ahoraIso, regla);
  if (utiles.length === 0) return { tipo: "sin-horas" };
  const secas = utiles.map((f) => esSeca(f, regla));
  if (secas.every((s) => s === null)) return { tipo: "sin-dato" };
  const sinHuecos = utiles.every(
    (f, i) => i === 0 || Date.parse(f.inicioUtc) - Date.parse(utiles[i - 1].inicioUtc) === 3_600_000,
  );
  if (sinHuecos && secas.every((s) => s === true)) {
    return { tipo: "todo-seco", resto: utiles[0].horaLocal > regla.desdeHora };
  }

  const ventanas: Ventana[] = [];
  let inicio = -1;
  const cerrar = (fin: number) => {
    if (inicio >= 0 && fin - inicio >= regla.minHoras) {
      ventanas.push({ desde: utiles[inicio].horaLocal, hasta: utiles[fin - 1].horaLocal + 1 });
    }
    inicio = -1;
  };
  secas.forEach((s, i) => {
    // Un hueco en la serie (una hora que no vino) también corta la ventana.
    const seguida = i > 0 && Date.parse(utiles[i].inicioUtc) - Date.parse(utiles[i - 1].inicioUtc) === 3_600_000;
    if (s === true) {
      if (inicio >= 0 && !seguida) cerrar(i);
      if (inicio < 0) inicio = i;
    } else {
      cerrar(i);
    }
  });
  cerrar(utiles.length);

  return ventanas.length === 0 ? { tipo: "ninguna" } : { tipo: "ventanas", ventanas };
}

/** «Seco de 7 a 11 y de 17 a 20» · «Seco todo el día» · «Sin horas secas». */
export function textoDeLaLectura(l: LecturaSeca): string {
  switch (l.tipo) {
    case "sin-horas":
      return "Hoy ya no quedan horas por delante";
    case "sin-dato":
      return "Sin dato de lluvia";
    case "todo-seco":
      return l.resto ? "Seco el resto del día" : "Seco todo el día";
    case "ninguna":
      return "Sin horas secas";
    case "ventanas": {
      const trozos = l.ventanas.map((v) => `de ${v.desde} a ${v.hasta}`);
      const lista =
        trozos.length === 1 ? trozos[0] : `${trozos.slice(0, -1).join(", ")} y ${trozos[trozos.length - 1]}`;
      return `Seco ${lista}`;
    }
  }
}

/**
 * Ajuste del ritmo por calor a partir del WBGT.
 *
 * MÓDULO PURO: sin red, sin `new Date()`, sin BD. Todo lo que necesita entra
 * como argumento.
 *
 * FUENTE (carrera): Mantzios, K. et al. (2022). "Effects of Weather
 * Parameters on Endurance Running Performance: Discipline Specific
 * Analysis of 1258 Races." Medicine & Science in Sports & Exercise,
 * 54(1), 153-161. DOI: 10.1249/MSS.0000000000002769. 1.258 carreras,
 * 7.867 atletas, 42 países — el estudio más grande sobre esto que existe.
 *
 * Rango óptimo 7,5-15 °C WBGT y degradación de 0,3-0,4% por cada grado por
 * encima (o por debajo) de ese rango. Validación cruzada independiente: al
 * aplicar este mismo `k` al rango de Ely et al. 2007, predice una
 * degradación del 2,6%, y Ely midió 2,8% — a menos de un punto porcentual.
 */

export interface ParametrosAjusteCalor {
  /** Penalización por grado de WBGT fuera del rango óptimo, como fracción (0,0035 = 0,35%/°C). */
  kPorGrado: number;
  wbgtOptimoMin: number;
  wbgtOptimoMax: number;
}

/**
 * Valores por defecto de Mantzios 2022. Son un PUNTO DE PARTIDA, no una ley:
 * el entrenador los recalibra si su doctrina dice otra cosa.
 */
export const PARAMETROS_AJUSTE_CALOR_POR_DEFECTO: ParametrosAjusteCalor = {
  kPorGrado: 0.0035, // punto medio del rango 0,3-0,4%/°C publicado
  wbgtOptimoMin: 7.5,
  wbgtOptimoMax: 15,
};

export interface ResultadoAjusteRitmoCarrera {
  ritmoAjustadoSKm: number;
  /** Penalización aplicada, en % (positivo = más lento). */
  penalizacionPct: number;
  /** Grados de WBGT fuera del rango óptimo (0 si está dentro). */
  gradosFueraDeRango: number;
}

/**
 * Ajusta un ritmo de CARRERA por calor. Solo carrera — ver el porqué en
 * `estimarEscalonCiclismo` y `ajustarRitmoNatacion` más abajo.
 *
 * OJO, IMPORTANTE, y tiene que quedar aquí y no solo en un doc: `k` es un
 * SUELO, no una media. Mantzios 2022 mide corredores de ÉLITE en
 * competición. Ely et al. 2007 y Vihma 2010 muestran que los corredores más
 * lentos se degradan MÁS con el calor (pasan más tiempo expuestos, cargan
 * más masa corporal por unidad de superficie de disipación). La DIRECCIÓN
 * de ese efecto está respaldada; la MAGNITUD para corredores amateur NO
 * está publicada. Aplicar este `k` a un atleta popular probablemente
 * SUBESTIMA su penalización real.
 */
export function ajustarRitmoCarrera(
  ritmoSKm: number,
  wbgtC: number,
  parametros: ParametrosAjusteCalor = PARAMETROS_AJUSTE_CALOR_POR_DEFECTO,
): ResultadoAjusteRitmoCarrera {
  const { kPorGrado, wbgtOptimoMin, wbgtOptimoMax } = parametros;

  let gradosFueraDeRango = 0;
  if (wbgtC > wbgtOptimoMax) gradosFueraDeRango = wbgtC - wbgtOptimoMax;
  else if (wbgtC < wbgtOptimoMin) gradosFueraDeRango = wbgtOptimoMin - wbgtC;

  const penalizacionPct = gradosFueraDeRango * kPorGrado * 100;
  const ritmoAjustadoSKm = ritmoSKm * (1 + gradosFueraDeRango * kPorGrado);

  return { ritmoAjustadoSKm, penalizacionPct, gradosFueraDeRango };
}

// ─────────────────────────────── Ciclismo ──────────────────────────────────

/**
 * En ciclismo la curva NO es una rampa: es un ESCALÓN.
 *
 * Peiffer & Abbiss (2011), "Influence of environmental temperature on 40 km
 * cycling time-trial performance", International Journal of Sports
 * Physiology and Performance — potencia media medida en un CRI de 40 km a
 * distintas temperaturas: 329 W (17°C) → 324 W (22°C) → 322 W (27°C), SIN
 * diferencia estadísticamente significativa entre esos tres puntos, y luego
 * un desplome a 309 W a 32°C.
 *
 * Poner ahí una rampa lineal (como en carrera) sería INVENTARSE la forma de
 * la curva que el propio estudio dice que no tiene esa forma. Por eso esto
 * NO devuelve un ritmo/potencia ajustados por fórmula: devuelve la TABLA
 * medida, para que quien la use compare contra el escalón real en vez de
 * contra una `k` que aquí no aplica. No reutilizar `kPorGrado` de carrera
 * para ciclismo — sería aplicar una pendiente donde los propios autores
 * midieron una meseta.
 */
export interface EscalonCiclismoMedido {
  /** WBGT aproximado de la condición medida, °C (los autores no reportan WBGT exacto). */
  wbgtAproximadoC: number;
  /** Potencia media medida en el CRI de 40 km, W. */
  potenciaMediaW: number;
  /** `false` en la meseta 17-27°C (sin diferencia significativa vs 17°C); `true` en el desplome de 32°C. */
  caidaSignificativa: boolean;
}

export const ESCALON_CICLISMO_PEIFFER_ABBISS_2011: readonly EscalonCiclismoMedido[] = [
  { wbgtAproximadoC: 17, potenciaMediaW: 329, caidaSignificativa: false },
  { wbgtAproximadoC: 22, potenciaMediaW: 324, caidaSignificativa: false },
  { wbgtAproximadoC: 27, potenciaMediaW: 322, caidaSignificativa: false },
  { wbgtAproximadoC: 32, potenciaMediaW: 309, caidaSignificativa: true },
];

/**
 * Punto medido MÁS CERCANO al WBGT dado — no interpola, porque interpolar
 * entre puntos de una meseta-y-luego-desplome inventaría una pendiente que
 * el estudio no midió. Úsalo para decir "estás en la zona sin penalización
 * medida" o "estás en la zona del desplome medido", no para sacar un
 * porcentaje continuo.
 */
export function escalonCiclismoMasCercano(wbgtC: number): EscalonCiclismoMedido {
  return ESCALON_CICLISMO_PEIFFER_ABBISS_2011.reduce((masCercano, punto) =>
    Math.abs(punto.wbgtAproximadoC - wbgtC) < Math.abs(masCercano.wbgtAproximadoC - wbgtC)
      ? punto
      : masCercano,
  );
}

// ─────────────────────────────── Natación ──────────────────────────────────

export interface ResultadoAjusteNatacion {
  ritmoAjustadoSPor100m: number;
  motivo: string;
}

/**
 * NATACIÓN: CERO evidencia, así que CERO ajuste. No es un hueco pendiente de
 * rellenar — es la conclusión: la variable que manda en piscina o aguas
 * abiertas es la TEMPERATURA DEL AGUA, no el WBGT del aire (que ni siquiera
 * se mide bien sobre una lámina de agua). Esta función existe para que quien
 * busque "ajuste de calor en natación" encuentre la respuesta EN EL CÓDIGO
 * — un identidad explicada — y no un silencio que parezca un olvido.
 */
export function ajustarRitmoNatacion(ritmoSPor100m: number): ResultadoAjusteNatacion {
  return {
    ritmoAjustadoSPor100m: ritmoSPor100m,
    motivo:
      "Sin evidencia publicada de que el WBGT del aire afecte al ritmo de natación; " +
      "la variable relevante es la temperatura del agua, que este módulo no recibe.",
  };
}

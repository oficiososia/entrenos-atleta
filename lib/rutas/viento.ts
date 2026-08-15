/**
 * Puntúa los bucles que YA genera `bucles.ts` por su componente de viento, para
 * que el atleta salga de CARA (mientras está fresco) y vuelva a FAVOR (cuando
 * ya está cansado).
 *
 * ─────────────────────────────────────────────────────────────────────────
 * Por qué esto NO reordena la geometría ni llama a nadie
 * ─────────────────────────────────────────────────────────────────────────
 *
 * `bucles.ts` ya prueba 4 rumbos de salida [0, 90, 180, 270] y ya sabe cuál
 * ajusta mejor la distancia. Lo único que faltaba era un criterio de
 * desempate: de esos candidatos que ya existen, ¿cuál sale más de cara?
 *
 * Módulo PURO a propósito: sin red, sin BD, sin `new Date()`. El viento entra
 * como argumento (`VientoEnRuta`) — este fichero no importa nada de
 * `lib/meteo/`, que es donde vive la lógica de obtenerlo. Así se puede testear
 * con cualquier viento inventado y no depende de que otro agente termine su
 * parte.
 */

/** Viento en el punto de salida. `direccionGrados` es de DÓNDE VIENE (convención meteorológica estándar), 0 = norte. */
export interface VientoEnRuta {
  velocidadKmh: number;
  direccionGrados: number;
}

/**
 * Parámetros de doctrina. VARIABLES, no constantes: el entrenador los
 * recalibra, este módulo no decide por su cuenta. Mismo patrón que
 * `ParametrosMaxHr` en `lib/athlete/max-hr.ts`.
 */
export interface ParametrosViento {
  /**
   * Por debajo de esta velocidad de viento, NO se corrige el orden.
   *
   * Yamashita et al. 2024 (J Appl Physiol 137(3):554-568, n=14 — el diseño
   * más cuidado de los tres citados abajo) encuentra que por debajo de 4 m/s
   * el efecto del viento sobre el ritmo de carrera cae DENTRO de la
   * variabilidad individual: no hay nada fiable que corregir, así que el
   * código no debe dar la lata reordenando bucles por una diferencia que es
   * ruido de medida. 4 m/s = 14,4 km/h.
   */
  umbralVientoKmh: number;
  /**
   * Velocidad de referencia (km/h) usada SOLO para dar forma a la puntuación
   * relativa entre rumbos con el modelo aerodinámico de Martin et al. 1998
   * (ver `puntuarRumboPorViento`). No pretende ser la velocidad real del
   * atleta en esta ruta —no la conocemos aquí— así que el número en sí es
   * NO VERIFICADO: una velocidad de crucero de entrenamiento en llano,
   * puesta para que la fórmula tenga con qué trabajar. Lo que importa es el
   * ORDEN que produce entre los 4 rumbos, no su valor absoluto.
   */
  velocidadReferenciaKmh: number;
}

export const PARAMETROS_VIENTO_POR_DEFECTO: ParametrosViento = {
  umbralVientoKmh: 14.4,
  velocidadReferenciaKmh: 25, // NO VERIFICADO — ver comentario del campo.
};

/**
 * Componente de viento EN CONTRA a lo largo de un rumbo, en km/h.
 * Positivo = de cara. Negativo = a favor.
 *
 * `viento.direccionGrados` es de dónde VIENE el viento. Si el atleta sale
 * exactamente hacia esa dirección (rumbo === direccionGrados), va derecho
 * hacia la fuente del viento: de cara al 100%. Por eso la proyección es
 * `cos(rumbo − direccionGrados)` y no `cos(rumbo − (direccionGrados+180))`.
 *
 * Es proyección pura, sin umbral ni corrección: un valor geométrico que
 * cualquier otro código (p. ej. una flecha de viento en pantalla) puede usar
 * tal cual. El umbral y la corrección por viento cruzado viven en
 * `puntuarRumboPorViento`, que es quien decide si hay que actuar sobre esto.
 */
export function componenteEnContraKmh(rumboGrados: number, viento: VientoEnRuta): number {
  const diffRad = ((rumboGrados - viento.direccionGrados) * Math.PI) / 180;
  return viento.velocidadKmh * Math.cos(diffRad);
}

/** Componente perpendicular al rumbo (viento de costado), en km/h. Sin signo con sentido propio: solo se usa su magnitud. */
function componenteLateralKmh(rumboGrados: number, viento: VientoEnRuta): number {
  const diffRad = ((rumboGrados - viento.direccionGrados) * Math.PI) / 180;
  return viento.velocidadKmh * Math.sin(diffRad);
}

/**
 * Puntúa un rumbo de salida: MEJOR cuanto más de CARA vaya el primer tercio
 * del bucle (que es, en `puntosDelBucle`, el tramo que sale en línea recta
 * hacia `rumbo` antes de girar por los otros dos vértices).
 *
 * Por qué se puntúa el PRIMER tercio y no la ruta completa
 * ──────────────────────────────────────────────────────────
 * El viento a favor NO compensa al de cara — la asimetría es de ~4:1. En una
 * ida y vuelta a potencia constante, el tramo de cara consume la mayoría del
 * tiempo total (la media que manda es armónica, no aritmética: si vas más
 * lento de cara, pasas más TIEMPO expuesto a él). Promediar el bucle entero
 * diluiría justo lo que importa: que el tramo duro caiga primero, con el
 * atleta fresco, y el tramo fácil caiga al final, cuando ya está cansado.
 * Por eso se puntúa el rumbo de salida, no un balance neto del recorrido.
 *
 * Por qué NO basta con `componenteEnContraKmh`
 * ──────────────────────────────────────────────
 * La potencia aerodinámica va con `v_aire² · v_suelo`, no con `v³`
 * (Martin et al. 1998, J Appl Biomech 14(3):276-291, R²=0,97) — y `v_aire`
 * es el módulo del viento RELATIVO completo, no solo su componente frontal.
 * Si aquí solo mirásemos `componenteEnContraKmh`, un viento perfectamente de
 * costado puntuaría 0 —igual que sin viento— y eso es falso: un lateral
 * cuesta de verdad (~+16% de potencia a 30 km/h con viento de costado fuerte,
 * por el aumento de `v_aire` aunque la componente frontal sea nula).
 *
 * La corrección es de una línea: usar `v_aire·(v+w_frontal)` en vez de
 * `(v+w_frontal)²`. `v_aire` es `hypot(v+w_frontal, w_lateral)`, así que ya
 * lleva dentro el coste del lateral aunque `w_frontal` sea 0.
 *
 * Se resta `v²` (el caso sin viento) para que la puntuación sea 0 cuando no
 * hay viento y crezca/decrezca según el bucle salga a peor o mejor.
 *
 * Umbral
 * ──────
 * Por debajo de `parametros.umbralVientoKmh` se devuelve 0 sin más cálculo:
 * ver el porqué (Yamashita 2024) en `ParametrosViento.umbralVientoKmh`.
 *
 * Nota sobre carrera a pie: el coste del viento en carrera NO está zanjado
 * en la literatura — hay un factor 3 entre fuentes: Pugh 1971 da +35 s/km,
 * Davies 1980 da +20 s/km y Yamashita et al. 2024 da +12 s/km, los tres con
 * 20 km/h de viento de cara a ritmo 4:00/km. Como no hay un número único
 * defendible, este módulo NO intenta traducir el viento a segundos/km por
 * disciplina: usa el mismo proxy aerodinámico (bien fundamentado, R²=0,97)
 * para puntuar el ORDEN de los 4 rumbos, sea running o riding. El único
 * número de la literatura de carrera que SÍ se usa es el umbral de Yamashita
 * (arriba), porque es un hallazgo sobre CUÁNDO no hay nada que corregir, no
 * sobre CUÁNTO corregir — y eso sí está bien sostenido en su diseño (n=14,
 * el más cuidado de los tres).
 */
export function puntuarRumboPorViento(
  rumboGrados: number,
  viento: VientoEnRuta,
  parametros: ParametrosViento = PARAMETROS_VIENTO_POR_DEFECTO,
): number {
  if (viento.velocidadKmh < parametros.umbralVientoKmh) return 0;

  const v = parametros.velocidadReferenciaKmh;
  const wFrontal = componenteEnContraKmh(rumboGrados, viento);
  const wLateral = componenteLateralKmh(rumboGrados, viento);

  // Línea de la corrección: v_aire·(v+w_frontal) en vez de (v+w_frontal)².
  const vAire = Math.hypot(v + wFrontal, wLateral);
  return vAire * (v + wFrontal) - v * v;
}

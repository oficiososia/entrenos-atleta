/**
 * Modelo de las instalaciones donde el atleta puede hacer su sesión.
 *
 * Dos fuentes con papeles distintos, y la distinción NO es un detalle de
 * implementación: es lo que decide qué se le puede enseñar al atleta.
 *
 *  - OpenStreetMap da COBERTURA: dónde hay un gimnasio, una piscina o una
 *    pista. Funciona en cualquier pueblo, es gratis y no necesita clave.
 *  - Los datos abiertos municipales dan FICHA: horario, web, si se paga y —lo
 *    único que de verdad importa para prescribir natación— de cuánto es el
 *    vaso.
 *
 * Por qué hacen falta las dos: medido sobre España el 2026-08-13, OSM tiene
 * `length` (largo del vaso) en 368 piscinas de 417.093, y `fee` en UNA de las
 * 1.173 pistas de atletismo del país. El mapa está; la ficha no. Y una lista
 * de piscinas sin saber si el vaso es de 25 o de 50 no es una herramienta de
 * entrenador: son 4×100 que no sabes si son 4 largos u 8.
 */

export const TIPOS_INSTALACION = [
  "gimnasio",
  "piscina",
  "pista-atletismo",
] as const;

export type TipoInstalacion = (typeof TIPOS_INSTALACION)[number];

/**
 * Qué cuesta entrar. `desconocido` es un valor de primera clase a propósito:
 * es el caso MAYORITARIO fuera de las ciudades con portal de datos abiertos,
 * y fingir que algo es gratis porque nadie lo ha marcado sería mentirle al
 * atleta. La interfaz tiene que saber decir «no lo sé».
 */
export type Acceso = "libre" | "pago" | "socios" | "desconocido";

/**
 * Para qué sirve un vaso. Es la clasificación con más valor de todo el
 * módulo, y sale del texto real del Ayuntamiento de Madrid: de los 92
 * polideportivos, la fórmula que más se repite (30 veces) es
 * «vaso de 25 m y vaso de enseñanza».
 *
 * Un vaso de enseñanza es poco profundo y corto; uno de recreo o infantil no
 * se nada. Si se cuentan como piscina, el atleta acaba plantado delante de un
 * chapoteo con una serie de 400. Solo `nado` es prescriptible.
 */
export type UsoVaso = "nado" | "ensenanza" | "recreo" | "infantil" | "otro";

export type Vaso = {
  /** Largo en metros; `null` cuando el texto no lo dice (recreo, infantil…). */
  largoM: number | null;
  uso: UsoVaso;
  /**
   * `true` cubierto, `false` al aire libre, `null` si el texto no lo separa.
   * No es cosmético: un vaso de 50 m al aire libre en Madrid existe de junio
   * a septiembre, y prescribir en él en enero es prescribir en nada.
   */
  cubierto: boolean | null;
  /** «2 vasos de 50 m» aparece 5 veces en el censo: hay que contarlos. */
  cantidad: number;
};

/**
 * De dónde salió cada dato. El proyecto ya persiste citas en el copiloto por
 * la misma razón: un número sin procedencia no se puede discutir ni corregir.
 * Aquí además la procedencia decide la confianza — OSM lo edita cualquiera,
 * el censo municipal lo publica quien gestiona la instalación.
 */
export type FuenteDato = {
  origen: "osm" | "municipal";
  /** Identificador dentro del origen: `way/12345`, `madrid:200186:10183549`. */
  ref: string;
  /** Cuándo se leyó, en ISO. Los datos municipales se refrescan por lotes. */
  leidoEn: string;
};

export type Instalacion = {
  /** `osm:way/12345` — estable, y permite volver al objeto original. */
  id: string;
  tipo: TipoInstalacion;
  nombre: string | null;
  lat: number;
  lon: number;
  /** Metros en línea recta desde el atleta. No es distancia de camino. */
  distanciaM: number;

  // ---- Ficha. Todo opcional: fuera de las ciudades con portal, no hay nada.
  acceso: Acceso;
  web: string | null;
  telefono: string | null;
  horario: string | null;

  /** Solo piscinas. Vacío ≠ «no tiene vasos»: es «no lo sabemos». */
  vasos: Vaso[];

  /** Solo pistas de atletismo: tartán, tierra… tal cual venga de OSM. */
  superficie: string | null;
  /** Solo pistas: número de calles. */
  calles: number | null;

  fuentes: FuenteDato[];
};

/**
 * Los vasos en los que se puede prescribir una serie, del más largo al más
 * corto. Devuelve vacío si solo hay enseñanza y chapoteo — que es justo el
 * caso en el que la interfaz NO debe llamar «piscina» a esto sin matizar.
 */
export function vasosDeNado(instalacion: Instalacion): Vaso[] {
  return instalacion.vasos
    .filter((v) => v.uso === "nado")
    .sort((a, b) => (b.largoM ?? 0) - (a.largoM ?? 0));
}

/**
 * Orden con el que se le enseñan al atleta.
 *
 * Ordenar solo por distancia parece lo obvio y es peor: en la primera prueba
 * en vivo (Sol, 5 km) las dos fichas de arriba eran «Sin nombre en el mapa»
 * sin un solo dato, a 567 y 666 m, y la piscina de 25 m con horario y tarifas
 * quedaba enterrada. Para decidir dónde nadar, «vaso de 25 a 2,8 km» gana a
 * «algo sin identificar a 567 m».
 *
 * Tres escalones, y dentro de cada uno la distancia manda:
 *   0 — sirve ya: tiene nombre y, si es piscina, medida del vaso.
 *   1 — identificable: tiene nombre, falta la medida.
 *   2 — solo un punto en el mapa, sin nombre ni datos.
 */
function utilidad(instalacion: Instalacion): 0 | 1 | 2 {
  if (instalacion.nombre === null) return 2;
  if (instalacion.tipo !== "piscina") return 0;
  return vasosDeNado(instalacion).some((v) => v.largoM !== null) ? 0 : 1;
}

export function ordenarParaElAtleta(instalaciones: Instalacion[]): Instalacion[] {
  return [...instalaciones].sort(
    (a, b) => utilidad(a) - utilidad(b) || a.distanciaM - b.distanciaM,
  );
}

/**
 * Etiqueta corta para la tarjeta: «50 m», «25 m», «25 m · 2 vasos».
 * `null` cuando no consta, para que quien pinte decida si dice «sin datos»
 * en vez de recibir un texto vacío que parezca un cero.
 */
export function etiquetaVaso(instalacion: Instalacion): string | null {
  const nado = vasosDeNado(instalacion);
  if (nado.length === 0) return null;

  const principal = nado[0];
  if (principal.largoM === null) return null;

  const base = `${principal.largoM} m`;
  return principal.cantidad > 1 ? `${base} · ${principal.cantidad} vasos` : base;
}

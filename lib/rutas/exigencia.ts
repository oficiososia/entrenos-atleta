import type { Step, WorkoutStructure } from "@/lib/workouts/structure";
import type { ZoneRange } from "@/lib/zones";

/**
 * Del entreno estructurado a lo que el TERRENO tiene que dar.
 *
 * Es la pieza que nadie más tiene. Strava, Komoot y Garmin generan rutas por
 * distancia y desnivel total; ninguno sabe que hoy son 6×3' en Z4 y que por
 * tanto hace falta un tramo llano de ~800 m que se pueda repetir seis veces.
 * Aquí es donde el plan del entrenador se convierte en una condición sobre el
 * mapa.
 *
 * Deliberadamente NO genera rutas: traduce. Lo que se hace con la exigencia
 * —buscar segmentos, puntuar candidatas— vive en otro sitio.
 */

export type Exigencia = {
  /** «6×3' en Z4» — lo que el atleta reconoce de su sesión. */
  etiqueta: string;
  /**
   * `null` = no se sabe (el buscador libre con IA cuando la frase no la dice;
   * mejoras IA 14-dic-2026). Solo hace falta para pasar minutos a metros.
   */
  zona: string | null;
  repeticiones: number;
  /** Metros que hay que poder rodar del tirón, sin parar ni girar. */
  largoM: number;
  /**
   * Ventana de pendiente media aceptable, en %. Un tramo fuera de aquí no
   * sirve, por mucho que mida lo que toca. `null` = cualquier terreno: la
   * frase del buscador libre no lo dice (mejoras IA 14-dic-2026).
   */
  pendiente: { min: number; max: number } | null;
  /** De dónde sale `largoM`: prescrito en metros o calculado desde el tiempo. */
  origen: "distancia" | "tiempo";
};

/**
 * Ventana de pendiente por defecto: llano de verdad.
 *
 * ±2% no es un número redondo elegido al azar: por debajo de eso la pendiente
 * deja de mandar sobre el ritmo y el atleta puede sostener su zona sin pelearse
 * con el terreno. Es también el umbral con el que el censo de segmentos
 * distingue «llano» de «repecho».
 */
const LLANO = { min: -2, max: 2 };

/**
 * Cuando el entrenador escribe «cuesta» en el modificador, el llano deja de
 * servir: lo que hace falta es una rampa repetible.
 *
 * `modifier` es texto libre del modelo de entreno («cuesta 5-7%», «de pie»,
 * «al 100%»), pensado justo para lo que el esquema no puede reducir. Leerlo
 * aquí es usar el dato que el entrenador YA escribe, en vez de pedirle que
 * rellene un campo nuevo.
 */
const RE_CUESTA = /cuesta|subida|repecho|rampa|puerto/i;
const SUBIDA = { min: 3, max: 12 };

/** Si el modificador trae «5-7%», esa es la ventana y no una inventada. */
const RE_PORCENTAJE = /(\d+(?:[.,]\d+)?)\s*[-–a]\s*(\d+(?:[.,]\d+)?)\s*%/;

function ventanaDePendiente(modifier: string | undefined): { min: number; max: number } {
  if (!modifier) return LLANO;

  const explicito = RE_PORCENTAJE.exec(modifier);
  if (explicito) {
    const a = Number.parseFloat(explicito[1].replace(",", "."));
    const b = Number.parseFloat(explicito[2].replace(",", "."));
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }

  return RE_CUESTA.test(modifier) ? SUBIDA : LLANO;
}

/**
 * Ritmo medio de una zona, en segundos por kilómetro.
 *
 * En `ZoneRange` de pace, `low` es el ritmo MÁS LENTO (número mayor) y `high`
 * el más rápido. El punto medio es la estimación honesta: prescribir por el
 * extremo rápido daría tramos más largos de los que el atleta va a recorrer.
 */
function ritmoMedio(zona: ZoneRange): number {
  return (zona.low + zona.high) / 2;
}

/**
 * Rango en el que un ritmo humano por kilómetro es creíble: de 2:00 (120 s,
 * récord del mundo largo) a 15:00 (900 s, andando).
 *
 * El guardia existe por una mina concreta del modelo de zonas de este
 * proyecto: `ZoneRange` se usa con DOS monedas distintas según la disciplina
 * —segundos por km en natación y carrera, **W/kg en ciclismo**— y los dos son
 * `number`. Pasar por error las zonas de bici (Z4 ≈ 4 W/kg) haría que
 * `180 s / 4 × 1000` diera un tramo de 45 km, o al revés series de metros.
 * Nada en los tipos lo impide, así que lo impide esto.
 */
const RITMO_MIN_S_KM = 120;
const RITMO_MAX_S_KM = 900;

function esRitmoCreible(ritmo: number): boolean {
  return Number.isFinite(ritmo) && ritmo >= RITMO_MIN_S_KM && ritmo <= RITMO_MAX_S_KM;
}

/**
 * Metros que recorre el atleta en `segundos` a su ritmo de `zonaCodigo`.
 * `null` si no hay zona para ese código o su valor no parece un ritmo.
 *
 * Lo usa también `distancia-sesion.ts`: es el mismo cálculo y, sobre todo, el
 * mismo guardia contra las zonas en W/kg.
 */
export function metrosEnZona(
  segundos: number,
  zonaCodigo: string,
  zonas: readonly ZoneRange[],
): number | null {
  const zona = zonas.find((z) => z.zoneCode.toUpperCase() === zonaCodigo.toUpperCase());
  if (!zona) return null;

  const ritmo = ritmoMedio(zona);
  if (!esRitmoCreible(ritmo)) return null;

  return Math.round((segundos / ritmo) * 1000);
}

type Bruto = {
  zona: string;
  modifier: string | undefined;
  repeticiones: number;
  duracionS: number | null;
  distanciaM: number | null;
};

/**
 * Recorre el árbol de pasos acumulando las repeticiones heredadas. Un `repeat`
 * de 2 con un `repeat` de 3 dentro son 6 repeticiones del paso de dentro.
 */
function recorrer(pasos: Step[], repsHeredadas: number, salida: Bruto[]): void {
  for (const paso of pasos) {
    if (paso.type === "repeat") {
      recorrer(paso.children ?? [], repsHeredadas * (paso.reps ?? 1), salida);
      continue;
    }

    // Solo los esfuerzos mandan sobre el terreno. Los descansos se hacen en
    // cualquier sitio, y una rampa no pide un tramo constante.
    if (paso.type !== "interval") continue;

    const zona = paso.target?.zone;
    if (!zona) continue;

    salida.push({
      zona,
      modifier: paso.target?.modifier,
      repeticiones: repsHeredadas * (paso.reps ?? 1),
      duracionS: paso.duration_s ?? null,
      distanciaM: paso.distance_m ?? null,
    });
  }
}

function etiquetaDe(bruto: Bruto, largoM: number): string {
  const cuanto =
    bruto.duracionS != null
      ? bruto.duracionS % 60 === 0
        ? `${bruto.duracionS / 60}'`
        : `${Math.floor(bruto.duracionS / 60)}'${String(bruto.duracionS % 60).padStart(2, "0")}"`
      : `${largoM} m`;

  const veces = bruto.repeticiones > 1 ? `${bruto.repeticiones}×` : "";
  return `${veces}${cuanto} en ${bruto.zona}`;
}

/**
 * Zonas cuyo esfuerzo exige terreno bueno. En Z1 y Z2 se rueda por donde sea:
 * pedir un tramo llano de 40 minutos para un rodaje suave sería absurdo y
 * dejaría al atleta sin resultados.
 */
const EXIGEN_TERRENO = /^Z[3-8]$/i;

export function exigenciasDeLaSesion(
  estructura: WorkoutStructure | null,
  zonas: readonly ZoneRange[],
): Exigencia[] {
  if (!estructura) return [];

  const brutos: Bruto[] = [];
  recorrer(estructura.steps, 1, brutos);

  const porZona = new Map<string, ZoneRange>();
  for (const z of zonas) porZona.set(z.zoneCode.toUpperCase(), z);

  const exigencias: Exigencia[] = [];

  for (const bruto of brutos) {
    if (!EXIGEN_TERRENO.test(bruto.zona)) continue;

    let largoM: number;
    let origen: Exigencia["origen"];

    if (bruto.distanciaM != null) {
      largoM = bruto.distanciaM;
      origen = "distancia";
    } else if (bruto.duracionS != null) {
      const zona = porZona.get(bruto.zona.toUpperCase());
      // Sin ritmo del atleta no se puede pasar de minutos a metros. Se descarta
      // en vez de inventar una velocidad: un tramo de la longitud equivocada es
      // peor que no proponer ninguno.
      if (!zona) continue;
      const ritmo = ritmoMedio(zona);
      // Si no parece un ritmo, no lo es: ver `esRitmoCreible`.
      if (!esRitmoCreible(ritmo)) continue;
      largoM = Math.round((bruto.duracionS / ritmo) * 1000);
      origen = "tiempo";
    } else {
      continue;
    }

    if (largoM <= 0) continue;

    exigencias.push({
      etiqueta: etiquetaDe(bruto, largoM),
      zona: bruto.zona.toUpperCase(),
      repeticiones: bruto.repeticiones,
      largoM,
      pendiente: ventanaDePendiente(bruto.modifier),
      origen,
    });
  }

  // El tramo más largo manda: si cabe el más exigente, caben los demás.
  return exigencias.sort((a, b) => b.largoM - a.largoM);
}

/**
 * La exigencia que se le enseña al atleta: una, la que decide. Enseñar cuatro
 * condiciones distintas convierte una respuesta en un problema.
 */
export function exigenciaPrincipal(
  estructura: WorkoutStructure | null,
  zonas: readonly ZoneRange[],
): Exigencia | null {
  return exigenciasDeLaSesion(estructura, zonas).at(0) ?? null;
}

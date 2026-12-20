/**
 * FUENTE ÚNICA de color semántico: zonas, disciplinas y magnitudes.
 *
 * Antes de este módulo convivían CUATRO paletas de zona contradictorias en
 * este repo — `--zone-1..7` en globals.css, `HR_ZONE_COLORS` y
 * `POWER_ZONE_COLORS` en lib/actividades/zones.ts, y `ZONE_COLORS` en
 * lib/workouts/profile.ts. Z3 tenía TRES valores distintos según quién la
 * pintara, Z5 y Z7 compartían rojo, y Z8 no existía. Como además ninguna
 * coincidía con la app del entrenador, la misma sesión se veía de un color
 * para quien la prescribe y de otro para quien la ejecuta.
 *
 * Reglas:
 *  1. Aquí NO hay hex. Todo devuelve `var(--zone-z4)` y equivalentes, así el
 *     cambio a modo oscuro lo hace el CSS (Z8 y las disciplinas cambian de
 *     tono) sin que ningún componente tenga que enterarse.
 *  2. Ningún otro fichero escribe un hex de zona o disciplina. Si necesitas
 *     un color aquí no contemplado, se añade el token en globals.css y el
 *     accesor en este módulo — nunca un literal en el componente.
 */

export const ZONE_CODES = [
  "Z1",
  "Z2",
  "Z3",
  "Z4",
  "Z5",
  "Z6",
  "Z7",
  "Z8",
] as const;

export type ZoneCode = (typeof ZONE_CODES)[number];

export type DisciplineCode = "natacion" | "ciclismo" | "carrera";

function isZoneCode(value: string): value is ZoneCode {
  return (ZONE_CODES as readonly string[]).includes(value);
}

/**
 * Color de fondo de una zona, como referencia a variable CSS.
 * `null`/desconocida cae a Z1 (la más neutra) en vez de inventar un color.
 */
export function zoneColor(zone: string | null | undefined): string {
  if (!zone) return "var(--zone-z1)";
  const code = zone.toUpperCase();
  return isZoneCode(code) ? `var(--zone-${code.toLowerCase()})` : "var(--zone-z1)";
}

/**
 * Tinta legible SOBRE el color de zona. No es una elección estética: sale de
 * medir el contraste real de cada tono (Z6 con texto blanco da 2.26:1, que es
 * ilegible; con tinta oscura da 7.53:1).
 */
export function zoneFgColor(zone: string | null | undefined): string {
  if (!zone) return "var(--zone-z1-fg)";
  const code = zone.toUpperCase();
  return isZoneCode(code) ? `var(--zone-${code.toLowerCase()}-fg)` : "var(--zone-z1-fg)";
}

/**
 * TINTA de una zona: su color cuando es TEXTO (≥ 4,5:1 sobre blanco, el
 * fondo y su propio tinte). Estilo iPhone (20-dic-2026).
 */
export function zoneTextColor(zone: string | null | undefined): string {
  if (!zone) return "var(--zone-z1-text)";
  const code = zone.toUpperCase();
  return isZoneCode(code) ? `var(--zone-${code.toLowerCase()}-text)` : "var(--zone-z1-text)";
}

/** TINTE de una zona: su relleno al 16 % sobre la tarjeta (fondo de chips). */
export function zoneTintColor(zone: string | null | undefined): string {
  return `color-mix(in srgb, ${zoneColor(zone)} 16%, var(--color-surface))`;
}

/** Color de disciplina como variable CSS (tiene par claro/oscuro). */
export function disciplineColor(d: DisciplineCode | null | undefined): string {
  if (!d) return "var(--color-fg-muted)";
  return `var(--discipline-${d})`;
}

/**
 * Clases Tailwind de disciplina, para iconos y fondos suaves.
 * Van contra los tokens `--color-discipline-*` declarados en `@theme`, así
 * que heredan el par claro/oscuro igual que las variables.
 */
export const DISCIPLINE_TEXT: Record<DisciplineCode, string> = {
  natacion: "text-discipline-natacion",
  ciclismo: "text-discipline-ciclismo",
  carrera: "text-discipline-carrera",
};

export const DISCIPLINE_BG: Record<DisciplineCode, string> = {
  natacion: "bg-discipline-natacion/10",
  ciclismo: "bg-discipline-ciclismo/10",
  carrera: "bg-discipline-carrera/10",
};

/* -------------------------------------------------------------------------- */
/* Puente cubos de zona de la actividad → modelo de 8 zonas del entrenador    */
/* -------------------------------------------------------------------------- */

/**
 * La actividad trae 5 cubos de FC y 7 de potencia; el entrenador prescribe
 * sobre 8 zonas. El puente se hace por SEMÁNTICA DE INTENSIDAD, no por índice
 * crudo: lo que importa es que «umbral» se pinte del color de umbral en las
 * dos apps, no que el cuarto bucket se pinte del cuarto color.
 *
 * FC (5 zonas, el modelo clásico):
 *   1 recuperación · 2 fondo · 3 tempo · 4 umbral · 5 anaeróbico
 *   → Z1 · Z2 · Z3 · Z4 · Z5
 *   El modelo no distingue por encima de anaeróbico, así que Z6-Z8 no tienen
 *   equivalente en FC. No los inventamos.
 *
 * Potencia (7 zonas, modelo Coggan — ver POWER_ZONE_FTP_BOUNDS):
 *   1 recuperación activa · 2 fondo · 3 tempo · 4 umbral · 5 VO2máx ·
 *   6 capacidad anaeróbica · 7 neuromuscular
 *   → Z1 · Z2 · Z3 · Z4 · Z5 · Z6 · Z7
 *   Z8 (neuromuscular puro del entrenador) queda sin equivalente: Coggan
 *   agrupa en su Z7 lo que el entrenador separa en Z7/Z8.
 */
const HR_TO_ZONE: readonly ZoneCode[] = ["Z1", "Z2", "Z3", "Z4", "Z5"];
const POWER_TO_ZONE: readonly ZoneCode[] = [
  "Z1",
  "Z2",
  "Z3",
  "Z4",
  "Z5",
  "Z6",
  "Z7",
];

/**
 * Código de zona del entrenador para el cubo `index` (0-based) de la actividad.
 * `total` distingue el modelo: 5 → FC, 7 → potencia. Cualquier otro tamaño
 * (o un índice fuera de rango) se reparte proporcionalmente sobre las 8
 * zonas, que es lo honesto cuando no reconocemos el modelo de origen.
 */
export function bucketToZone(index: number, total: number): ZoneCode {
  const table =
    total === HR_TO_ZONE.length
      ? HR_TO_ZONE
      : total === POWER_TO_ZONE.length
        ? POWER_TO_ZONE
        : null;

  if (table) {
    return table[Math.min(Math.max(index, 0), table.length - 1)];
  }

  // Modelo desconocido: reparte el índice sobre Z1-Z8 conservando el orden
  // de intensidad, en vez de truncar a las primeras zonas.
  const safeTotal = Math.max(total, 1);
  const ratio = Math.min(Math.max(index, 0), safeTotal - 1) / Math.max(safeTotal - 1, 1);
  return ZONE_CODES[Math.round(ratio * (ZONE_CODES.length - 1))];
}

/** Color directo para un cubo de zona de la actividad, sin pasar por el código. */
export function bucketColor(index: number, total: number): string {
  return zoneColor(bucketToZone(index, total));
}

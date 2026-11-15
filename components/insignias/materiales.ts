/**
 * LOS MATERIALES de las insignias: los metales del pin (bisel, filetes y
 * relieve) y los esmaltes que rellenan sus campos.
 *
 * Los METALES son constantes de dibujo y no colores de interfaz: el oro, la
 * plata y el cobre de una pieza de esmalte duro no cambian con el tema, igual
 * que no cambia una medalla de verdad al apagar la luz. Cada uno trae cinco
 * paradas de luz (de la más alta a la más honda) más su sombra y su brillo.
 * El metal MATE es el de una pieza sin ganar y es el único que sigue al tema:
 * acero claro sobre papel, pizarra sobre Noche. Sus valores (y los del esmalte
 * en ciego y la sombra de contacto) viven en `insignias.module.css` como
 * propiedades de la pieza, con `light-dark()`: escritos ahí, los compila el
 * CSS de la app para los navegadores que aún no lo entienden; en un `style`
 * en línea no pasarían por esa compilación.
 *
 * Los ESMALTES salen de los tokens de `app/globals.css` (Amanecer, latón,
 * entrenador y disciplinas), y sus tintas se mezclan con `color-mix()` a
 * partir de ellos. El papel y la Noche del esmalte son `--papel` y `--noche`,
 * los tokens FIJOS de la marca: los de interfaz se invierten con el tema y un
 * esmalte no se invierte.
 *
 * Lo usan `insignia.tsx` y `escenas.tsx`. Todos los colores se aplican por
 * `style` (las propiedades CSS aceptan `var()` y `light-dark()`; los atributos
 * de presentación de SVG, no).
 */

/**
 * Los cinco niveles de la escalera (15-nov-2026, `NIVELES` de
 * `lib/grupo-social/insignias.ts`): cobre · plata · oro · platino · aurora.
 * El platino es una plata fría y más pulida (azulada, de más contraste); la
 * AURORA, el de arriba, es el metal irisado de Amanecer: del rosa del alba
 * al violeta de la última hora de la noche, sobre un hondo de ciruela.
 */
export type Metal = "oro" | "plata" | "cobre" | "platino" | "aurora" | "mate";

export interface MaterialMetal {
  /** Cinco paradas, de la luz a la sombra. */
  s: readonly [string, string, string, string, string];
  /** El hondo: grosor del canto, sombra del relieve. */
  hondo: string;
  /** El brillo de arista. */
  luz: string;
  /** Sin pulir: ni brillo de canto ni lustre sobre el esmalte. */
  mate?: boolean;
}

export const METALES: Record<Metal, MaterialMetal> = {
  // El oro arranca en el latón de Nexo (#C9A468 en el centro).
  oro: { s: ["#FFF3CF", "#E8C987", "#C9A468", "#9A773B", "#6B5226"], hondo: "#4A3816", luz: "#FFF8E8" },
  plata: { s: ["#FFFFFF", "#E4E8EC", "#B9C0C8", "#8A929C", "#5C636D"], hondo: "#3A4049", luz: "#FFFFFF" },
  cobre: { s: ["#FFE4CF", "#EDB089", "#C77C4E", "#94512D", "#62331A"], hondo: "#45220F", luz: "#FFF0E4" },
  platino: { s: ["#FFFFFF", "#EEF4FA", "#C3D0DF", "#8597AE", "#4F5E73"], hondo: "#2D3746", luz: "#FFFFFF" },
  aurora: { s: ["#FFF1EC", "#F8C9BE", "#E4949F", "#A4628E", "#5B3866"], hondo: "#371F43", luz: "#FFF6F2" },
  mate: {
    s: ["var(--mate-0)", "var(--mate-1)", "var(--mate-2)", "var(--mate-3)", "var(--mate-4)"],
    hondo: "var(--mate-hondo)",
    luz: "var(--mate-luz)",
    mate: true,
  },
};

/**
 * El papel del esmalte (`--papel`, fijo): el token de interfaz que vale papel
 * (`--color-bg`) pasa a Noche en oscuro, y el blanco de un dorsal no se vuelve
 * negro.
 */
const PAPEL = "var(--papel)";

/** Los esmaltes por su papel en el dibujo. `noche` es `--noche`, también fijo. */
export const ESMALTES = {
  noche: "var(--noche)",
  papel: PAPEL,
  laton: "var(--color-laton)",
  coach: "var(--color-coach)",
  natacion: "var(--discipline-natacion)",
  ciclismo: "var(--discipline-ciclismo)",
  carrera: "var(--discipline-carrera)",
  /** La espuma del agua: el azul del nado aclarado hacia el papel. */
  agua: `color-mix(in oklab, var(--discipline-natacion) 45%, ${PAPEL})`,
  /** Lo que queda sin marcar (días del mes, el halo del sol): latón lavado. */
  arena: `color-mix(in oklab, var(--color-laton) 30%, ${PAPEL})`,
  /** Colinas y laderas lejanas: el azul del entrenador hundido en la Noche. */
  ladera: "color-mix(in oklab, var(--color-coach) 45%, var(--noche))",
  /** La cara en sombra de una montaña. */
  sombra: "color-mix(in oklab, var(--color-coach) 62%, var(--noche))",
} as const;

export type Esmalte = keyof typeof ESMALTES;

/**
 * Sin ganar, el esmalte se queda en relieve sobre metal mate: dos tonos, uno
 * para lo que en color es oscuro y otro para lo claro, de modo que la escena
 * se sigue leyendo en hueco.
 */
const OSCUROS: ReadonlySet<Esmalte> = new Set<Esmalte>([
  "noche",
  "coach",
  "natacion",
  "ciclismo",
  "carrera",
  "laton",
  "ladera",
  "sombra",
]);
const CIEGO_CLARO = "var(--ciego-claro)";
const CIEGO_OSCURO = "var(--ciego-oscuro)";

/** El color de un esmalte, en color o en ciego (pieza sin ganar). */
export function esmalte(e: Esmalte, ciego: boolean): string {
  if (!ciego) return ESMALTES[e];
  return OSCUROS.has(e) ? CIEGO_OSCURO : CIEGO_CLARO;
}

/** La sombra de contacto bajo el pin: más honda en oscuro. */
export const SOMBRA_DE_CONTACTO = "var(--sombra-de-contacto)";

/** El destello del desbloqueo: la luz del oro (dorado, no blanco). */
export const LUZ_DORADA = METALES.oro.s[0];

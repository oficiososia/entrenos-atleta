/**
 * El CONTRATO de un kit de marca (19-dic-2026).
 *
 * La app es la misma para todos; lo que cambia de un club a otro es su kit:
 * paleta, logo, iconos de la app instalada y tipografía. El nombre de la app
 * («Nexo») NO es del kit: es de la app.
 *
 * Un kit es DATOS puros (sin React ni CSS): lo leen el layout, el manifiesto,
 * el service worker y `next.config.ts`, que no puede importar componentes.
 * El logo va aparte, en `marcas/logos.tsx`. Cómo se crea un kit nuevo:
 * `marcas/README.md`.
 */

/** Un color con su valor en tema claro y en oscuro (lo que pinta `light-dark()`). */
export type Par = { claro: string; oscuro: string };

/**
 * Las PRIMITIVAS de color de la marca. De ellas sale todo el cromo de
 * `app/globals.css` (`--color-brand*`, latón, cielo, oro, vidrio, superficies
 * oscuras…). Cada una se publica como `--marca-<nombre>`; los valores de Nexo
 * son además los que `globals.css` trae por defecto.
 *
 * Los colores con SIGNIFICADO (zonas, disciplinas, métricas, estados) no son
 * de la marca y no están aquí: un Z4 es verde en todos los clubes.
 */
export type ColoresDeMarca = {
  /** La tinta: texto, botón principal, fondo de la app instalada. Nexo: Noche. */
  tinta: string;
  /** La tinta al pasar por encima. */
  tintaHover: string;
  /** El papel: el fondo claro. Nexo: Papel. */
  papel: string;
  /** El texto claro sobre fondo oscuro (un pelo más apagado que el papel). */
  papelTexto: string;
  /** Ese texto claro al pasar por encima. */
  papelHover: string;
  /** El fondo de la app en tema oscuro (más hondo que la tinta). */
  fondoOscuro: string;
  /** La segunda superficie en tema oscuro (tarjetas sobre tarjetas). */
  superficieOscura: string;
  /** El acento: la firma de la marca (en Nexo, el latón). Nunca texto. */
  acento: Par;
  /** El acento vivo: el brillo del degradado «oro» y de las medallas. */
  acentoVivo: Par;
  /** El acento cuando TIENE que ser texto (≥ 4,5:1 sobre el papel). */
  acentoTexto: string;
  /** El color del entrenador fuera del chat (avatar, «Borja te dice»). */
  secundario: Par;
  /** Ese color como texto en tema oscuro (AA sobre las superficies oscuras). */
  secundarioTextoOscuro: string;
  /** Las tres paradas del cielo de la cabecera, de arriba a abajo. */
  cielo: { claro: [string, string, string]; oscuro: [string, string, string] };
  /** Los grises de la interfaz: su temperatura es de la marca (Nexo, cálidos de papel). */
  neutros: NeutrosDeMarca;
};

/**
 * Los NEUTROS: grises de superficies, bordes y textos secundarios. En tema
 * oscuro, `superficie-2` y el borde salen de `superficieOscura` y `tintaHover`.
 * Los de texto se usan sobre el blanco, el papel y `superficie2`: ≥ 4,5:1 en
 * los tres (y en oscuro, sobre `superficieOscura`).
 */
export type NeutrosDeMarca = {
  /** La segunda superficie en claro (chips, píldoras, pistas). */
  superficie2: string;
  /** El borde en claro. */
  borde: string;
  /** El borde que casi no se ve (separadores de lista). */
  bordeSutil: Par;
  /** La fila de HOY en una lista: un pelo por encima de la superficie. */
  filaHoy: Par;
  /** Texto secundario (`--color-fg-muted`). */
  textoSuave: Par;
  /** Texto terciario (`--color-fg-subtle`): pies, etiquetas. */
  textoTenue: Par;
  /** El respaldo opaco del vidrio en claro (sin backdrop-filter). */
  vidrioSolido: string;
  /** Las barras de datos sin significado (volumen, carga). */
  barraDatos: Par;
};

export type IconosDeMarca = {
  /** PNG 192×192 (Android, notificaciones). */
  png192: string;
  /** PNG 512×512. */
  png512: string;
  /** PNG 512×512 con zona segura para recorte (Android «maskable»). */
  maskable512: string;
  /** PNG 180×180 de la pantalla de inicio de iOS. */
  apple180: string;
  /** El icono vectorial. */
  svg: string;
  /** El vectorial con zona segura. */
  svgMaskable: string;
  /** Silueta monocroma 96×96 para la barra de notificaciones de Android. */
  badge96: string;
  /** El `.ico` del navegador. */
  favicon: string;
};

export type FuenteDeMarca = {
  /**
   * La pila de `font-family` que se publica como `--font-nexo`. La de Nexo
   * encadena los dos `localFont` de `app/layout.tsx`. Otra marca puede poner
   * aquí su familia, declarada con `@font-face` en `marcas/fuentes.css`.
   */
  pila: string;
};

export type KitDeMarca = {
  /** Identificador estable, el valor de `NEXT_PUBLIC_MARCA` (kebab-case). */
  id: string;
  /** El nombre del club o la marca, para textos alternativos («Logo de …»). */
  nombre: string;
  colores: ColoresDeMarca;
  iconos: IconosDeMarca;
  /**
   * Prefijo de las pantallas de arranque de iOS: cada una es
   * `<prefijo><ancho>x<alto>.png`, con los tamaños de `marcas/arranque.ts`.
   * `null` = sin pantallas (iOS enseña el fondo hasta que hidrata).
   */
  arranque: string | null;
  fuente: FuenteDeMarca;
};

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
  /**
   * El ESTILO de la marca, cuando no es el de Nexo (20-dic-2026). Opcional:
   * sin él, la app sale con el estilo de serie de `app/globals.css` (el de
   * Nexo, hueso y latón). Con él, el layout pisa los tokens de PAPEL
   * (`--color-bg`, `--color-surface`, `--color-fg*`, `--color-brand*`…) y
   * fija los del estilo iPhone (sombras en capas, cabecera con degradado,
   * letra de títulos y cifras, barra lateral). Ver `variablesDeEstilo`.
   */
  estilo?: EstiloDeMarca;
};

/**
 * El estilo «iPhone» de una marca (Tritones Rioja, 20-dic-2026; canvas
 * «Nexo estilo iPhone», página Tokens). Todos los colores de texto están
 * medidos (WCAG 2.1 AA ≥ 4,5:1) sobre la superficie donde se usan; el
 * comentario de cada campo dice sobre cuál.
 */
export type EstiloDeMarca = {
  superficies: {
    /** El fondo de la app (iOS: #f2f2f7 / negro). */
    fondo: Par;
    /** Las tarjetas (blanco / #1c1c1e). */
    tarjeta: Par;
    /** Segunda superficie: campos, chips, pistas. */
    tarjeta2: Par;
    /** Filete de 1 px. */
    borde: Par;
    /** El separador de filas de una lista agrupada. */
    bordeSutil: Par;
    /** La fila de hoy en una lista. */
    filaHoy: Par;
  };
  texto: {
    /** Tinta principal. */
    tinta: Par;
    /** Secundario: ≥ 4,5:1 sobre fondo, tarjeta y tarjeta2. */
    suave: Par;
    /** Terciario: pies y etiquetas, ≥ 4,5:1 sobre tarjeta y fondo. */
    tenue: Par;
  };
  acento: {
    /** El botón principal y su texto encima (≥ 4,5:1). */
    boton: Par;
    botonHover: Par;
    botonTexto: Par;
    /** El acento como TEXTO (enlaces, la pestaña activa). */
    texto: Par;
    /** El tinte de las tarjetas destacadas (tinta encima ≥ 4,5:1). */
    tinte: Par;
    /** El relleno de marca (gráficos, puntos). No es texto: 3:1. */
    relleno: Par;
    /** El anillo de foco. */
    foco: Par;
  };
  /** El segundo acento (Meta, el naranja): hoy, carreras, lo que pide atención. */
  meta: {
    /** Relleno con texto blanco encima (≥ 4,5:1). */
    relleno: string;
    /** Tinte de chips y su tinta (≥ 4,5:1 sobre el tinte). */
    tinte: Par;
    tinta: Par;
    /** Meta como texto sobre la barra lateral (Abismo). */
    sobreOscuro: string;
  };
  /** La cabecera de marca: un degradado con SOLO texto blanco encima. */
  cabecera: {
    fondo: string;
    sombra: string;
    /** Botón translúcido sobre la cabecera (texto blanco). */
    boton: string;
  };
  forma: {
    /** Sombra de las tarjetas (en capas, sin filete). */
    sombraTarjeta: Par;
    /** Sombra de los botones destacados. */
    sombraBoton: string;
    radioTarjeta: string;
    radioCabecera: string;
    /**
     * Los radios de los controles (23-dic-2026). Opcionales: sin ellos, los
     * de serie de globals.css (todo botón y chip en píldora). Las píldoras de
     * verdad (segmentados, insignias, puntos, círculos) no cambian nunca.
     */
    /** Botones con texto (principal, secundario, enlaces con forma). */
    radioBoton?: string;
    /** Chips con texto (filtros, sugerencias, etiquetas elegibles). */
    radioChip?: string;
    /** Campos, selects y botones rectangulares sueltos. */
    radioControl?: string;
    /** Las esquinas de arriba de las hojas inferiores. */
    radioHoja?: string;
    /**
     * El botón principal (`.boton-oro`, 23-dic-2026). Opcional: sin él, el de
     * serie de globals.css (peso 800 y halo de latón).
     */
    botonPrincipal?: {
      /** Peso de la letra («600»). */
      peso: string;
      /** Su sombra («none» para el relleno plano de iOS). */
      halo: string;
    };
    /**
     * El control segmentado (23-dic-2026). Opcional: sin él, el de serie de
     * globals.css (pista de vidrio en píldora, elegida rellena en tinta).
     */
    segmentado?: {
      /** La pista (el carril gris de iOS). */
      pista: Par;
      /** El pulgar que marca la elegida. */
      pulgar: Par;
      /** Su sombra suave. */
      sombraPulgar: string;
      /** Radio de la pista y del pulgar (concéntricos: pista − relleno de 2). */
      radioPista: string;
      radioPulgar: string;
    };
  };
  letra: {
    /** La de la interfaz (la del sistema; Inter de respaldo). */
    cuerpo: string;
    /** Títulos de pantalla y de cabecera. */
    titulos: string;
    /** Las cifras grandes (CTL, cuentas atrás). */
    cifras: string;
    /** La notación de los entrenos (10x500Z4). */
    mono: string;
  };
  /** La barra lateral de escritorio. */
  lateral: {
    fondo: string;
    texto: string;
    textoSuave: string;
    icono: string;
    /** La entrada elegida: relleno y su texto. */
    elegida: string;
    elegidaTexto: string;
    /** Las tarjetas de dentro (la sesión de hoy, la carrera). */
    tarjeta: string;
  };
  /**
   * Las ZONAS de esta marca: relleno para barras y puntos (siempre con su
   * nombre al lado) y tinta para el texto. Las zonas no son de la marca: es
   * el juego del estilo iPhone (`marcas/zonas-iphone.ts`), con los tonos de
   * serie pasados a los colores de iOS. Sin él, las de globals.css.
   */
  zonas?: Record<"z1" | "z2" | "z3" | "z4" | "z5" | "z6" | "z7" | "z8", { relleno: string; tinta: Par }>;
  /**
   * Los colores de la FORMA (la gráfica de CTL, ATL y TSB; 23-dic-2026).
   * Opcional: sin él, los de serie de globals.css (`--pmc-*`). Fondo y fatiga
   * son una pareja categórica validada con el método de `dataviz` (banda de
   * luminosidad, croma, separación con daltonismo ≥ 25 y contraste ≥ 3:1
   * sobre la tarjeta); la frescura es un ESTADO y va como texto (≥ 4,5:1
   * sobre la tarjeta y sobre el fondo de la app).
   */
  pmc?: {
    /** Forma de fondo (CTL): la línea con relleno. */
    ctl: Par;
    /** Fatiga (ATL): la segunda línea. */
    atl: Par;
    /** Frescura (TSB) de cero para arriba, como texto. */
    tsbPositiva: Par;
    /** Frescura por debajo de cero, como texto. */
    tsbNegativa: Par;
    /** Lo que acompaña sin ser el dato (otro periodo, la media): gris a 3:1. */
    contexto: Par;
  };
};

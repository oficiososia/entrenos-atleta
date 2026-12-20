import type { KitDeMarca } from "../tipos";

/**
 * TRITONES RIOJA (19-dic-2026).
 *
 * Sale del manual de marca de su demo (`tritones-demo/src/index.css`, «brand.css
 * · Manual de marca Tritones Rioja»): Abismo (#0f2e2c) de tinta, Espuma
 * (#f3f8f7) de papel, Tritón (#13a397) de acento, Profundo (#0b6b64) cuando el
 * acento es texto, Laguna (#1b4947) y Meta (#fe9001), el naranja, para el
 * entrenador. Letra: Barlow (`marcas/fuentes.css`).
 *
 * Lo que el manual NO trae y aquí se ha derivado (revisar con el club): los
 * tonos del tema oscuro, el cielo de la cabecera y el naranja oscurecido
 * (#b35f00) que hace falta para que el del entrenador pase AA como texto.
 * Logos: los PNG oficiales de su web (`public/marcas/tritones-rioja/`); no hay SVG.
 */
export const tritonesRioja: KitDeMarca = {
  id: "tritones-rioja",
  nombre: "Tritones Rioja",
  colores: {
    tinta: "#0f2e2c", // Abismo
    tintaHover: "#1b4947", // Laguna
    papel: "#f3f8f7", // Espuma
    papelTexto: "#e8f1ef",
    papelHover: "#c9d9d6",
    fondoOscuro: "#081a19",
    superficieOscura: "#15403d",
    acento: { claro: "#13a397", oscuro: "#2fc0b3" }, // Tritón
    acentoVivo: { claro: "#5cc9bf", oscuro: "#8fe0d7" },
    acentoTexto: "#0b6b64", // Profundo
    secundario: { claro: "#b35f00", oscuro: "#fe9001" }, // Meta
    secundarioTextoOscuro: "#ffb04d",
    cielo: {
      claro: ["#6cc8bd", "#a8e0d9", "#d8f0ec"],
      oscuro: ["#0a2423", "#123f3c", "#1b4947"],
    },
    // Fríos, con un punto de verde. `borde` (#dde7e5) y `textoTenue` en claro
    // (#5b6b69, «gris») son los del manual; el resto, derivados. Contraste de
    // `textoTenue`: 5,6:1 sobre blanco, 4,8:1 sobre superficie2; en oscuro,
    // 5,1:1 sobre superficieOscura.
    neutros: {
      superficie2: "#e6efed",
      borde: "#dde7e5",
      bordeSutil: { claro: "#e7efed", oscuro: "#17302e" },
      filaHoy: { claro: "#f6faf9", oscuro: "#0f2a28" },
      textoSuave: { claro: "#2c4442", oscuro: "#c2d3d0" },
      textoTenue: { claro: "#5b6b69", oscuro: "#9db1ad" },
      vidrioSolido: "#fbfefd",
      barraDatos: { claro: "#7f908d", oscuro: "#4c5f5c" },
    },
  },
  iconos: {
    png192: "/marcas/tritones-rioja/icon-192.png",
    png512: "/marcas/tritones-rioja/icon-512.png",
    maskable512: "/marcas/tritones-rioja/icon-maskable-512.png",
    apple180: "/marcas/tritones-rioja/icon-180.png",
    svg: "/marcas/tritones-rioja/icon.svg",
    svgMaskable: "/marcas/tritones-rioja/icon-maskable.svg",
    badge96: "/marcas/tritones-rioja/badge-96.png",
    favicon: "/marcas/tritones-rioja/icon-192.png",
  },
  arranque: null,
  fuente: { pila: '"Barlow", system-ui, sans-serif' },
};

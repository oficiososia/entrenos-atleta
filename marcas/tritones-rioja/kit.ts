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
/** La letra del sistema: SF Pro en Apple, Inter si está, Segoe UI en Windows. */
const LETRA_SISTEMA = '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", system-ui, sans-serif';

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
  // La interfaz va en la letra del sistema (SF Pro en el iPhone, Inter o
  // Segoe UI en Windows); Barlow 700, la del manual, en títulos y cifras
  // (`estilo.letra`). Canvas «Nexo estilo iPhone», Tokens (20-dic-2026).
  fuente: { pila: LETRA_SISTEMA },
  estilo: {
    superficies: {
      fondo: { claro: "#f2f2f7", oscuro: "#000000" },
      tarjeta: { claro: "#ffffff", oscuro: "#1c1c1e" },
      tarjeta2: { claro: "#e5e5ea", oscuro: "#2c2c2e" },
      borde: { claro: "#e3e3e8", oscuro: "#38383a" },
      bordeSutil: { claro: "#ededf2", oscuro: "#2c2c2e" },
      filaHoy: { claro: "#f5faf9", oscuro: "#242426" },
    },
    // Medidos: #1c1c1e 17:1; #4f4f55 7,7:1 sobre blanco y 6,9:1 sobre
    // #f2f2f7; #66666b 5,7:1 sobre blanco. En oscuro, #aeaeb2 7,7:1 y
    // #98989d 4,8:1 sobre #2c2c2e.
    texto: {
      tinta: { claro: "#1c1c1e", oscuro: "#ffffff" },
      suave: { claro: "#4f4f55", oscuro: "#aeaeb2" },
      tenue: { claro: "#66666b", oscuro: "#98989d" },
    },
    acento: {
      boton: { claro: "#0b6b64", oscuro: "#2fc0b3" }, // Profundo · blanco encima 6,4:1
      botonHover: { claro: "#08524d", oscuro: "#5cd0c5" },
      botonTexto: { claro: "#ffffff", oscuro: "#0f2e2c" }, // en oscuro, Abismo 6,4:1
      texto: { claro: "#0b6b64", oscuro: "#2fc0b3" }, // 5,7:1 sobre #f2f2f7; 7,5:1 sobre #1c1c1e
      tinte: { claro: "#e3f4f3", oscuro: "#1a3c3b" }, // tinta 14,99:1; Profundo 5,60:1
      relleno: { claro: "#13a397", oscuro: "#2fc0b3" }, // Tritón: solo gráfico (3,1:1)
      foco: { claro: "#13a397", oscuro: "#2fc0b3" },
    },
    meta: {
      relleno: "#b35f00", // blanco encima 4,61:1
      tinte: { claro: "#fdf1e4", oscuro: "#402c17" },
      tinta: { claro: "#8a4a00", oscuro: "#ffc27a" }, // 6,17:1 y 8,3:1 sobre su tinte
      sobreOscuro: "#ffc27a", // 9,15:1 sobre Abismo
    },
    cabecera: {
      // Punto más claro (#0e7f76) con blanco: 4,87:1.
      fondo:
        "radial-gradient(90% 120% at 100% 0%, rgb(19 163 151 / 0.35) 0%, rgb(19 163 151 / 0) 60%), linear-gradient(135deg, #0b6b64 0%, #0c5a54 55%, #0f3f3b 100%)",
      sombra: "0 2px 6px rgb(11 107 100 / 0.14), 0 18px 40px rgb(11 107 100 / 0.24)",
      boton: "rgb(15 46 44 / 0.32)", // con filete blanco al 22 %: blanco 6,90:1
    },
    forma: {
      sombraTarjeta: {
        claro: "0 1px 2px rgb(15 46 44 / 0.05), 0 6px 18px rgb(15 46 44 / 0.07)",
        oscuro: "0 0 0 1px rgb(255 255 255 / 0.06)",
      },
      sombraBoton: "0 4px 12px rgb(11 107 100 / 0.28)",
      radioTarjeta: "18px",
      radioCabecera: "20px",
    },
    letra: {
      cuerpo: LETRA_SISTEMA,
      titulos: `"Barlow", ${LETRA_SISTEMA}`,
      cifras: `"Barlow", ${LETRA_SISTEMA}`,
      mono: 'ui-monospace, "SF Mono", "Geist Mono", Menlo, Consolas, monospace',
    },
    lateral: {
      fondo: "radial-gradient(120% 50% at 0% 0%, rgb(19 163 151 / 0.22) 0%, rgb(19 163 151 / 0) 70%), #0f2e2c",
      texto: "#d7efec", // 12,05:1 sobre Abismo
      textoSuave: "#9cc9c4", // 7,99:1 sobre Abismo; 6,45:1 sobre la tarjeta
      icono: "#2fc0b3",
      elegida: "#13a397",
      elegidaTexto: "#0f2e2c", // 4,64:1 sobre Tritón
      tarjeta: "#203d3b",
    },
    // Canvas, Tokens, «Colores que significan algo»: tinta ≥ 4,5:1 sobre
    // blanco, #f2f2f7 y su tinte del 16 %; en oscuro, sobre #1c1c1e y el 24 %.
    zonas: {
      z1: { relleno: "#8e8e93", tinta: { claro: "#5f5f66", oscuro: "#aeaeb2" } },
      z2: { relleno: "#3478f6", tinta: { claro: "#1d5fc9", oscuro: "#7aa9ff" } },
      z3: { relleno: "#1597d6", tinta: { claro: "#0b6699", oscuro: "#5cc0f0" } },
      z4: { relleno: "#3fa34d", tinta: { claro: "#2a7a35", oscuro: "#74cf80" } },
      z5: { relleno: "#e0a100", tinta: { claro: "#8a6100", oscuro: "#f2c14e" } },
      z6: { relleno: "#f0761e", tinta: { claro: "#a84a08", oscuro: "#ff9a52" } },
      z7: { relleno: "#e5484d", tinta: { claro: "#b52a2f", oscuro: "#ff8086" } },
      z8: { relleno: "#c8174a", tinta: { claro: "#a31239", oscuro: "#ff6f97" } },
    },
  },
};

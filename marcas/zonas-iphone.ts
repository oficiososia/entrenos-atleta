import type { EstiloDeMarca } from "./tipos";

/**
 * Las ZONAS del estilo iPhone (canvas «Nexo estilo iPhone», Tokens, «Colores
 * que significan algo»): los colores de sistema de iOS con los mismos tonos
 * que las de serie de globals.css (Z3 cian, Z4 verde…), así que una zona
 * significa lo mismo en cualquier marca. Tinta ≥ 4,5:1 sobre blanco, #f2f2f7
 * y su tinte del 16 %; en oscuro, sobre #1c1c1e y el 24 %. Las comparten Nexo
 * y Tritones Rioja (y el repo del entrenador, en su globals.css).
 */
export const ZONAS_IPHONE: NonNullable<EstiloDeMarca["zonas"]> = {
  z1: { relleno: "#8e8e93", tinta: { claro: "#5f5f66", oscuro: "#aeaeb2" } },
  z2: { relleno: "#3478f6", tinta: { claro: "#1d5fc9", oscuro: "#7aa9ff" } },
  z3: { relleno: "#1597d6", tinta: { claro: "#0b6699", oscuro: "#5cc0f0" } },
  z4: { relleno: "#3fa34d", tinta: { claro: "#2a7a35", oscuro: "#74cf80" } },
  z5: { relleno: "#e0a100", tinta: { claro: "#8a6100", oscuro: "#f2c14e" } },
  z6: { relleno: "#f0761e", tinta: { claro: "#a84a08", oscuro: "#ff9a52" } },
  z7: { relleno: "#e5484d", tinta: { claro: "#b52a2f", oscuro: "#ff8086" } },
  z8: { relleno: "#c8174a", tinta: { claro: "#a31239", oscuro: "#ff6f97" } },
};

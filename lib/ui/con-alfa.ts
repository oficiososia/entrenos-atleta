/**
 * `#rrggbb` + alfa → `rgba(r, g, b, a)` (19-dic-2026, kits de marca).
 *
 * Para donde un color de la marca (`marca.colores`, `marcas/`) se pinta con
 * transparencia y NO hay `var()` ni `color-mix`: Satori (`ImageResponse`),
 * el lienzo y las capas de MapLibre. En CSS normal, mejor
 * `color-mix(in srgb, var(--marca-…) X%, transparent)`.
 */
export function conAlfa(hex: string, alfa: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
}

/**
 * Las PANTALLAS DE ARRANQUE de iOS que pide la app instalada: una por tamaño
 * de iPhone, en vertical. Son las mismas para todas las marcas; cada kit pone
 * sus PNG con el prefijo de `KitDeMarca.arranque` (`<prefijo><ancho>x<alto>.png`).
 */
export const PANTALLAS_DE_ARRANQUE: { ancho: number; alto: number; media: string }[] = [
  { ancho: 1206, alto: 2622, media: pantalla(402, 874, 3) },
  { ancho: 1320, alto: 2868, media: pantalla(440, 956, 3) },
  { ancho: 1179, alto: 2556, media: pantalla(393, 852, 3) },
  { ancho: 1290, alto: 2796, media: pantalla(430, 932, 3) },
  { ancho: 1170, alto: 2532, media: pantalla(390, 844, 3) },
  { ancho: 1284, alto: 2778, media: pantalla(428, 926, 3) },
  { ancho: 1125, alto: 2436, media: pantalla(375, 812, 3) },
  { ancho: 1242, alto: 2688, media: pantalla(414, 896, 3) },
  { ancho: 828, alto: 1792, media: pantalla(414, 896, 2) },
  { ancho: 750, alto: 1334, media: pantalla(375, 667, 2) },
  { ancho: 1242, alto: 2208, media: pantalla(414, 736, 3) },
];

function pantalla(ancho: number, alto: number, densidad: number): string {
  return `(device-width: ${ancho}px) and (device-height: ${alto}px) and (-webkit-device-pixel-ratio: ${densidad}) and (orientation: portrait)`;
}

/** Las pantallas de arranque de un kit, listas para `metadata.appleWebApp.startupImage`. */
export function arranqueDe(prefijo: string | null): { url: string; media: string }[] {
  if (!prefijo) return [];
  return PANTALLAS_DE_ARRANQUE.map((p) => ({ url: `${prefijo}${p.ancho}x${p.alto}.png`, media: p.media }));
}

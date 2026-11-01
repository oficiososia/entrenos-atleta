import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";

import type { IconoDelTiempo } from "@/lib/meteo/tiempo-de-la-sesion";

/**
 * El dibujo de cada icono del tiempo (`IconoDelTiempo`, que sale del código
 * WMO en `lib/meteo/tiempo-de-la-sesion.ts`). UN sitio para la tira por horas
 * (`tarjeta-del-tiempo.tsx`), «Próximos días» (`proximos-dias.tsx`) y la fila
 * del calendario (`tiempo-en-la-fila.tsx`). Sin hooks: vale en servidor y en
 * cliente. Siempre `aria-hidden`: lo dice el nombre accesible de quien lo pinta.
 */
const ICONO: Record<IconoDelTiempo, LucideIcon> = {
  sol: Sun,
  luna: Moon,
  "sol-nubes": CloudSun,
  "luna-nubes": CloudMoon,
  nubes: Cloud,
  niebla: CloudFog,
  llovizna: CloudDrizzle,
  lluvia: CloudRain,
  nieve: CloudSnow,
  tormenta: CloudLightning,
};

/** El icono, o un hueco de su tamaño si no hay código (para no descuadrar la columna). */
export function IconoDelTiempoVista({ icono, className }: { icono: IconoDelTiempo | null; className?: string }) {
  if (!icono) return <span className={className} aria-hidden />;
  const Icono = ICONO[icono];
  return <Icono className={className} aria-hidden />;
}

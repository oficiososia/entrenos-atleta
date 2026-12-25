import type React from "react";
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
 * (`tarjeta-del-tiempo.tsx`), los días de la semana (`dias-de-la-semana.tsx`) y la fila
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

/*
 * ─────────────────────────────── Iconos CON COLOR ───────────────────────────────
 * Los de la vista «El tiempo» con el cielo de fondo (encargo 6, 2-nov-2026: «iconos
 * con color», como en las apps del tiempo). SVG propios, un único juego coherente
 * sobre 32×32: sol amarillo, luna crema, nubes blancas (gris la de atrás y la de
 * tormenta), gotas azules, copos blancos y el rayo amarillo. Fuera de esa vista
 * siguen los de trazo de arriba. `aria-hidden`: lo dice quien lo pinta.
 */
const SOL = "#ffc93d";
const LUNA = "#f4e7b4";
const NUBE = "#f5f8fc";
const NUBE_ATRAS = "#c3cfdc";
const NUBE_OSCURA = "#a3afc0";
const AGUA = "#5cbcff";
const RAYO = "#ffd23f";

/** La nube, de unos 20×12, colocada con `x`, `y` y `s` (escala). */
function Nube({ x, y, s = 1, color = NUBE }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M5.6 13h10.6a4.1 4.1 0 0 0 .7-8.15A5.6 5.6 0 0 0 6.3 5.9 3.6 3.6 0 0 0 5.6 13z"
      fill={color}
    />
  );
}

function Sol({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const rayos = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return (
      <line
        key={i}
        x1={cx + Math.cos(a) * (r + 2.2)}
        y1={cy + Math.sin(a) * (r + 2.2)}
        x2={cx + Math.cos(a) * (r + 4.4)}
        y2={cy + Math.sin(a) * (r + 4.4)}
      />
    );
  });
  return (
    <g>
      <g stroke={SOL} strokeWidth={2} strokeLinecap="round">
        {rayos}
      </g>
      <circle cx={cx} cy={cy} r={r} fill={SOL} />
    </g>
  );
}

function Luna({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  // Una media luna: el círculo menos otro desplazado.
  return (
    <path
      d={`M${cx + r * 0.35} ${cy - r} A${r} ${r} 0 1 0 ${cx + r} ${cy + r * 0.35} A${r * 0.78} ${r * 0.78} 0 0 1 ${cx + r * 0.35} ${cy - r} z`}
      fill={LUNA}
    />
  );
}

const DIBUJO: Record<IconoDelTiempo, React.ReactNode> = {
  sol: <Sol cx={16} cy={16} r={6.5} />,
  luna: <Luna cx={16} cy={16} r={9} />,
  "sol-nubes": (
    <>
      <Sol cx={12} cy={11.5} r={5} />
      <Nube x={7} y={11} s={1.15} />
    </>
  ),
  "luna-nubes": (
    <>
      <Luna cx={12.5} cy={11} r={6.5} />
      <Nube x={7} y={11} s={1.15} />
    </>
  ),
  nubes: (
    <>
      <Nube x={9} y={5} s={1} color={NUBE_ATRAS} />
      <Nube x={2.5} y={10} s={1.2} />
    </>
  ),
  niebla: (
    <>
      <Nube x={4} y={3} s={1.2} color={NUBE_ATRAS} />
      <g stroke="#dde4ec" strokeWidth={2} strokeLinecap="round">
        <line x1={6} y1={22} x2={26} y2={22} />
        <line x1={9} y1={26.5} x2={23} y2={26.5} />
      </g>
    </>
  ),
  llovizna: (
    <>
      <Nube x={3} y={2.5} s={1.2} />
      <g fill={AGUA}>
        <circle cx={11} cy={23} r={1.4} />
        <circle cx={16.5} cy={25.5} r={1.4} />
        <circle cx={22} cy={23} r={1.4} />
      </g>
    </>
  ),
  lluvia: (
    <>
      <Nube x={3} y={2} s={1.2} color="#e6ecf3" />
      <g stroke={AGUA} strokeWidth={2.2} strokeLinecap="round">
        <line x1={11.5} y1={21} x2={9.5} y2={26.5} />
        <line x1={17} y1={21} x2={15} y2={26.5} />
        <line x1={22.5} y1={21} x2={20.5} y2={26.5} />
      </g>
    </>
  ),
  nieve: (
    <>
      <Nube x={3} y={2} s={1.2} />
      <g fill="#ffffff" stroke="#b9dcff" strokeWidth={0.8}>
        <circle cx={11} cy={23} r={1.8} />
        <circle cx={16.5} cy={26} r={1.8} />
        <circle cx={22} cy={23} r={1.8} />
      </g>
    </>
  ),
  tormenta: (
    <>
      <Nube x={3} y={1.5} s={1.2} color={NUBE_OSCURA} />
      <path d="M17.5 17.5 13 24.5h3.6L14.8 30l6.4-8.4h-3.7l1.9-4.1z" fill={RAYO} />
    </>
  ),
};

export function IconoDelTiempoColor({ icono, className }: { icono: IconoDelTiempo | null; className?: string }) {
  if (!icono) return <span className={className} aria-hidden />;
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden focusable="false">
      {DIBUJO[icono]}
    </svg>
  );
}

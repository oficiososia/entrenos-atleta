import type { ReactNode } from "react";

/**
 * La cabecera de «Dónde entrenar»: el título sobre una franja con curvas de
 * nivel, como la esquina de un mapa topográfico. Es la única pantalla de la app
 * que va de TERRENO, y el fondo lo dice sin una palabra.
 *
 * Todo sale de los tokens: la franja es `--color-surface-2` con su filete
 * `--color-border`, y las curvas son `currentColor` (el `--color-fg`) a muy
 * baja opacidad, así que el tema claro y el oscuro se resuelven solos. Sin
 * color, sin sombra, sin degradado de color: lo único que se funde es la
 * MÁSCARA de las curvas hacia la izquierda, para que el título se lea limpio.
 * Son dos máscaras que se cortan (`mask-composite: intersect`): la que apaga
 * hacia la izquierda y un óvalo arriba a la izquierda que vacía el sitio del
 * título y la frase. En el móvil la franja es estrecha y la primera sola no
 * llegaba: las curvas pasaban por detrás de «Dónde entrenar».
 *
 * Las curvas no son un dibujo pegado: se calculan aquí, una vez, al cargar el
 * módulo, y son deterministas (mismo trazo en el servidor y en el navegador).
 * Una de cada cinco va más gruesa, como las curvas maestras de un mapa del IGN.
 *
 * Lo usa `app/(app)/donde-entrenar/page.tsx`, que mete en `children` el
 * selector «Al aire libre / Interior».
 */

type P = [number, number];

/** De puntos a un trazo cerrado y suave (Catmull-Rom pasado a Bézier cúbica). */
function trazoCerrado(puntos: readonly P[]): string {
  const n = puntos.length;
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(puntos[0][0])} ${f(puntos[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = puntos[(i - 1 + n) % n];
    const p1 = puntos[i];
    const p2 = puntos[(i + 1) % n];
    const p3 = puntos[(i + 2) % n];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}

/**
 * Las curvas de un cerro: anillos concéntricos que se deforman un poco más a
 * cada nivel, como el terreno de verdad (las de arriba, casi redondas; las de
 * abajo, con sus vaguadas).
 */
function cerro(cx: number, cy: number, niveles: number, paso: number, semilla: number): string[] {
  const muestras = 28;
  return Array.from({ length: niveles }, (_, k) => {
    const radio = 10 + (k + 1) * paso;
    const deforma = 0.08 + k * 0.012;
    const puntos: P[] = Array.from({ length: muestras }, (_, i) => {
      const a = (i / muestras) * Math.PI * 2;
      const r =
        radio *
        (1 +
          deforma * Math.sin(2 * a + semilla) +
          deforma * 0.6 * Math.sin(3 * a + semilla * 1.7 + k * 0.21) +
          deforma * 0.3 * Math.sin(5 * a + semilla * 0.5 + k * 0.37));
      // Algo más ancho que alto: los cerros se estiran a lo largo de su cresta.
      return [cx + r * Math.cos(a) * 1.35, cy + r * Math.sin(a)];
    });
    return trazoCerrado(puntos);
  });
}

const CURVAS = [...cerro(640, 70, 14, 17, 0.9), ...cerro(860, 250, 9, 19, 2.3)];

/** Un camino que cruza el terreno: la «ruta» del mapa, a trazos. */
const CAMINO = "M300 250C390 205 430 170 505 160S640 150 700 105 790 40 840 -10";

export function CabeceraDondeEntrenar({ children }: { children?: ReactNode }) {
  return (
    <header className="relative mb-6 overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]">
      <svg
        aria-hidden
        focusable="false"
        viewBox="0 0 900 240"
        preserveAspectRatio="xMaxYMid slice"
        className="pointer-events-none absolute inset-0 size-full text-[color:var(--color-fg)] [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent_8%,black_55%),radial-gradient(ellipse_120%_75%_at_0%_35%,transparent_55%,black_100%)]"
      >
        <g fill="none" stroke="currentColor">
          {CURVAS.map((d, i) => (
            <path
              key={i}
              d={d}
              vectorEffect="non-scaling-stroke"
              strokeWidth={i % 5 === 4 ? 1.25 : 0.75}
              strokeOpacity={i % 5 === 4 ? 0.2 : 0.11}
            />
          ))}
          <path
            d={CAMINO}
            vectorEffect="non-scaling-stroke"
            strokeWidth={1.25}
            strokeOpacity={0.32}
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
        </g>
      </svg>

      <div className="relative flex flex-col gap-5 px-4 pb-4 pt-7 sm:px-6 sm:pb-5 sm:pt-9">
        <div className="flex flex-col gap-1">
          <h1 className="text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
            Dónde entrenar
          </h1>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Rutas, tramos para series e instalaciones cerca de ti.
          </p>
        </div>
        {children}
      </div>
    </header>
  );
}

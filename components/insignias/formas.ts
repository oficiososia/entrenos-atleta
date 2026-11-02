/**
 * LA GEOMETRÍA de las insignias, en la caja de 120 × 120 en que se dibujan
 * todas: las siluetas (una por familia), el retranqueo con que se sacan de
 * ellas el aro, el bisel y el campo, y las piezas sueltas (estrella, destello).
 * Devuelve trazados `d` de SVG; pura. La usan `insignia.tsx` y `escenas.tsx`.
 */

export interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Redondeo a centésimas: trazados cortos y estables entre renders. */
export const r2 = (n: number) => Math.round(n * 100) / 100;

const RAD = Math.PI / 180;

/** La caja encogida `k` por cada lado (aro → bisel → campo). */
export const retranqueo = (b: Caja, k: number): Caja => ({ x: b.x + k, y: b.y + k, w: b.w - 2 * k, h: b.h - 2 * k });

function rectanguloRedondeado(b: Caja, radio: number): string {
  const r = Math.min(radio, b.w / 2, b.h / 2);
  const { x, y, w, h } = b;
  return (
    `M${r2(x + r)} ${r2(y)}H${r2(x + w - r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + w)} ${r2(y + r)}` +
    `V${r2(y + h - r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + w - r)} ${r2(y + h)}` +
    `H${r2(x + r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x)} ${r2(y + h - r)}V${r2(y + r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + r)} ${r2(y)}Z`
  );
}

/** Un polígono con las esquinas redondeadas (la cumbre). */
function poligonoRedondeado(pts: readonly (readonly [number, number])[], radio: number): string {
  let d = "";
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[(i - 1 + n) % n];
    const c = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lc = Math.hypot(c[0] - p[0], c[1] - p[1]);
    const k = Math.min(radio, la / 2, lc / 2);
    const p1 = [p[0] + ((a[0] - p[0]) / la) * k, p[1] + ((a[1] - p[1]) / la) * k];
    const p2 = [p[0] + ((c[0] - p[0]) / lc) * k, p[1] + ((c[1] - p[1]) / lc) * k];
    d += `${i ? "L" : "M"}${r2(p1[0])} ${r2(p1[1])}Q${r2(p[0])} ${r2(p[1])} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  return d + "Z";
}

/**
 * Las siluetas. La familia se lee por la forma: rachas en disco, distancias
 * en dorsal y cada constancia con la suya (pastilla, hoja, arco, ola, escudo,
 * cumbre).
 */
export const FORMAS = {
  disco: (b: Caja) => {
    const r = b.w / 2;
    const cx = b.x + r;
    const cy = b.y + r;
    return `M${r2(cx - r)} ${r2(cy)}a${r2(r)} ${r2(r)} 0 1 0 ${r2(2 * r)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-2 * r)} 0Z`;
  },
  pastilla: (b: Caja) => rectanguloRedondeado(b, b.h / 2),
  hoja: (b: Caja) => rectanguloRedondeado(b, 8),
  dorsal: (b: Caja) => rectanguloRedondeado(b, 5.5),
  arco: (b: Caja) => {
    const r = b.w / 2;
    const rb = 9;
    const { x, y, w, h } = b;
    return (
      `M${r2(x)} ${r2(y + r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + w)} ${r2(y + r)}V${r2(y + h - rb)}` +
      `Q${r2(x + w)} ${r2(y + h)} ${r2(x + w - rb)} ${r2(y + h)}H${r2(x + rb)}Q${r2(x)} ${r2(y + h)} ${r2(x)} ${r2(y + h - rb)}Z`
    );
  },
  escudo: (b: Caja) => {
    const { x, y, w, h } = b;
    const r = 7;
    return (
      `M${r2(x + r)} ${r2(y)}H${r2(x + w - r)}Q${r2(x + w)} ${r2(y)} ${r2(x + w)} ${r2(y + r)}V${r2(y + h * 0.46)}` +
      `C${r2(x + w)} ${r2(y + h * 0.76)} ${r2(x + w * 0.76)} ${r2(y + h * 0.91)} ${r2(x + w / 2)} ${r2(y + h)}` +
      `C${r2(x + w * 0.24)} ${r2(y + h * 0.91)} ${r2(x)} ${r2(y + h * 0.76)} ${r2(x)} ${r2(y + h * 0.46)}` +
      `V${r2(y + r)}Q${r2(x)} ${r2(y)} ${r2(x + r)} ${r2(y)}Z`
    );
  },
  ola: (b: Caja) => {
    const a = 3;
    const n = 5;
    const paso = b.w / n;
    const rb = 9;
    const { x, w, h } = b;
    const yb = b.y + h;
    let d = `M${r2(x)} ${r2(b.y + a)}q${r2(paso / 2)} ${-2 * a} ${r2(paso)} 0`;
    for (let i = 1; i < n; i++) d += `t${r2(paso)} 0`;
    return d + `V${r2(yb - rb)}Q${r2(x + w)} ${r2(yb)} ${r2(x + w - rb)} ${r2(yb)}H${r2(x + rb)}Q${r2(x)} ${r2(yb)} ${r2(x)} ${r2(yb - rb)}Z`;
  },
  cumbre: (b: Caja) => {
    const { x, y, w, h } = b;
    return poligonoRedondeado(
      [
        [x + w / 2, y],
        [x + w, y + h * 0.38],
        [x + w, y + h],
        [x, y + h],
        [x, y + h * 0.38],
      ],
      7.5,
    );
  },
} as const;

export type Forma = keyof typeof FORMAS;

/** Estrella de cinco puntas. */
export function estrella(cx: number, cy: number, R: number, r = R * 0.44, giro = -90): string {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 ? r : R;
    const a = (giro + i * 36) * RAD;
    d += `${i ? "L" : "M"}${r2(cx + radio * Math.cos(a))} ${r2(cy + radio * Math.sin(a))}`;
  }
  return d + "Z";
}

/** El destello de cuatro puntas (brillos del cielo y chispas del desbloqueo). */
export function destello(x: number, y: number, r: number): string {
  return (
    `M${r2(x)} ${r2(y - r)}Q${r2(x)} ${r2(y)} ${r2(x + r)} ${r2(y)}Q${r2(x)} ${r2(y)} ${r2(x)} ${r2(y + r)}` +
    `Q${r2(x)} ${r2(y)} ${r2(x - r)} ${r2(y)}Q${r2(x)} ${r2(y)} ${r2(x)} ${r2(y - r)}Z`
  );
}

/** Un punto sobre una circunferencia (ángulo en grados). */
export function polar(cx: number, cy: number, r: number, grados: number): [number, number] {
  return [cx + r * Math.cos(grados * RAD), cy + r * Math.sin(grados * RAD)];
}

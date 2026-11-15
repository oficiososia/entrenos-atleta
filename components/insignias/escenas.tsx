import type { ReactNode } from "react";

import { pathDeIcono } from "@/components/ui/icon";
import type { ClaveInsignia, DeporteDeHito } from "@/lib/grupo-social/insignias";

import type { DesnivelImpreso, Dorsal, Emblema } from "./catalogo";
import { destello, estrella, polar, r2 } from "./formas";
import type { Caja } from "./formas";
import type { Esmalte } from "./materiales";

/**
 * LAS ESCENAS: lo que va dentro del campo de esmalte de cada insignia, más lo
 * que asoma por detrás (cinta, laurel), lo que va sobre el aro (remaches) y lo
 * que se monta encima (banderola, estrellas, imperdibles, anillas). Todo en la
 * caja de 120 × 120.
 *
 * Tres niveles de detalle, uno por tamaño: `s` (36 px: silueta, color y cifra,
 * sin filetes finos ni letra), `l` (120 px) y `xl` (200 px: además, la letra
 * pequeña en relieve). Lo pinta `insignia.tsx`, que es quien da el `Pincel`.
 */

export type NivelDeDetalle = "s" | "l" | "xl";

/** Lo que una escena necesita para pintar: materiales ya resueltos y el detalle. */
export interface Pincel {
  lod: NivelDeDetalle;
  /** 120 o 200 px. */
  L: boolean;
  /** 200 px. */
  XL: boolean;
  /** Sin ganar: esmalte en ciego sobre metal mate. */
  ciego: boolean;
  /** El color de un esmalte (en ciego si toca). */
  c: (e: Esmalte) => string;
  /** Filete (metal pulido), cara del relieve, su sombra y su brillo. */
  filete: string;
  cara: string;
  hondo: string;
  luz: string;
  /** El latón de los imperdibles del dorsal (en ciego, el mismo mate). */
  caraOro: string;
  hondoOro: string;
  luzOro: string;
  /** El degradado del cielo de «La vuelta». */
  cielo: string;
  dorsal: Dorsal;
  /** Deporte y metros de D+ de la insignia de desnivel. */
  desnivel: DesnivelImpreso;
  /** Cifra, rótulo y adorno de los logros (escena genérica «emblema»). */
  emblema: Emblema;
  /** El esmalte del campo y su caja (para colocar el emblema y escoger la tinta). */
  campo: Esmalte;
  caja: Caja;
  /** Clase de la letra en relieve (la familia de Nexo). */
  letra: string;
}

export interface Escena {
  arte: (p: Pincel) => ReactNode;
  debajo?: (p: Pincel) => ReactNode;
  aro?: (p: Pincel) => ReactNode;
  encima?: (p: Pincel) => ReactNode;
}

const relleno = (fill: string, opacity?: number) => (opacity === undefined ? { fill } : { fill, opacity });
const trazo = (stroke: string, opacity?: number) => (opacity === undefined ? { stroke } : { stroke, opacity });

// ---------------------------------------------------------------------------
// Ayudas de dibujo
// ---------------------------------------------------------------------------

/** Letras y cifras en relieve: sombra abajo, luz arriba y cara de metal. */
function Relieve({
  t,
  x,
  y,
  size,
  p,
  anchor = "middle",
  ls = 0,
  peso = 900,
}: {
  t: string;
  x: number;
  y: number;
  size: number;
  p: Pincel;
  anchor?: "middle" | "start" | "end";
  ls?: number;
  peso?: number;
}) {
  const a = {
    x: r2(x),
    y: r2(y),
    fontSize: r2(size),
    textAnchor: anchor,
    letterSpacing: ls,
    fontWeight: peso,
    className: p.letra,
  };
  return (
    <>
      <text {...a} dy={r2(size * 0.028 + 0.5)} style={relleno(p.hondo, 0.8)}>
        {t}
      </text>
      <text {...a} dy={-0.4} style={relleno(p.luz, 0.75)}>
        {t}
      </text>
      <text {...a} style={relleno(p.cara)}>
        {t}
      </text>
    </>
  );
}

/** Remaches sobre una circunferencia (tantos como semanas en las rachas). */
function remaches(cx: number, cy: number, r: number, n: number, size: number, p: Pincel, giro = -90): ReactNode {
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = polar(cx, cy, r, giro + (i * 360) / n);
    return (
      <g key={i}>
        <circle cx={r2(x)} cy={r2(y + 0.35)} r={size} style={relleno(p.hondo, 0.6)} />
        <circle cx={r2(x)} cy={r2(y)} r={size} style={relleno(p.cara)} />
        {p.L && size > 1 ? (
          <circle cx={r2(x - size * 0.3)} cy={r2(y - size * 0.35)} r={r2(size * 0.35)} style={relleno(p.luz, 0.9)} />
        ) : null}
      </g>
    );
  });
}

/** Guilloché en rayos, grabado en el metal bajo el esmalte. */
function rayos(cx: number, cy: number, R: number, n: number, p: Pincel, op = 0.4): ReactNode {
  let d = "";
  for (let i = 0; i < n; i++) {
    const r0 = i % 2 ? R * 0.18 : R * 0.06;
    const [x0, y0] = polar(cx, cy, r0, (i * 360) / n);
    const [x1, y1] = polar(cx, cy, R, (i * 360) / n);
    d += `M${r2(x0)} ${r2(y0)}L${r2(x1)} ${r2(y1)}`;
  }
  return <path d={d} strokeWidth={0.45} fill="none" style={trazo(p.hondo, op)} />;
}

/** Guilloché en anillos. */
function anillos(cx: number, cy: number, R: number, paso: number, p: Pincel, op = 0.35): ReactNode {
  const out: ReactNode[] = [];
  for (let r = paso, i = 0; r < R; r += paso, i++) {
    out.push(<circle key={i} cx={cx} cy={cy} r={r2(r)} fill="none" strokeWidth={0.4} style={trazo(p.hondo, op)} />);
  }
  return out;
}

/** Laurel: dos ramas simétricas con hojas que crecen hacia arriba. */
function laurel(cx: number, cy: number, R: number, n: number, p: Pincel, a0: number, a1: number, tam: number): ReactNode {
  const hoja = "M0 0Q5 -3.3 10.5 0Q5 3.3 0 0Z";
  const sw = p.L ? 0.45 : 0.8;
  const [sx, sy] = polar(cx, cy, R, a0);
  const [ex, ey] = polar(cx, cy, R, a1);
  const hojas: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.35)) / n;
    const sc = tam * (1.05 - 0.3 * (i / n));
    for (const lado of [-1, 1]) {
      const [x, y] = polar(cx, cy, R + lado * 0.4, a);
      hojas.push(
        <g key={`${i}${lado}`} transform={`translate(${r2(x)} ${r2(y)}) rotate(${r2(a + 90 + lado * 34)}) scale(${r2(sc)})`}>
          <path d={hoja} strokeWidth={sw} style={{ fill: p.cara, stroke: p.hondo }} />
          {p.L ? <path d="M1.5 0H8.5" strokeWidth={0.4} style={trazo(p.hondo, 0.55)} /> : null}
        </g>,
      );
    }
  }
  const [tx, ty] = polar(cx, cy, R, a1 + 4);
  const rama = (
    <>
      <path
        d={`M${r2(sx)} ${r2(sy)}A${R} ${R} 0 0 1 ${r2(ex)} ${r2(ey)}`}
        fill="none"
        strokeWidth={p.L ? 1.4 : 2.4}
        strokeLinecap="round"
        style={trazo(p.cara)}
      />
      {hojas}
      <g transform={`translate(${r2(tx)} ${r2(ty)}) rotate(${r2(a1 + 94)}) scale(${r2(tam * 0.75)})`}>
        <path d={hoja} strokeWidth={sw} style={{ fill: p.cara, stroke: p.hondo }} />
      </g>
    </>
  );
  return (
    <>
      <g>{rama}</g>
      <g transform={`translate(${2 * cx} 0) scale(-1 1)`}>{rama}</g>
    </>
  );
}

/** Banderola horizontal con las colas plegadas por detrás. */
function banderola(p: Pincel, cx: number, cy: number, w: number, h: number, color: Esmalte, texto: string, fs: number): ReactNode {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  const t = p.L ? 8 : 9;
  const n = h * 0.32;
  const sw = p.L ? 0.9 : 2;
  const colaI = `M${r2(x0 + 5)} ${r2(y0 + 3.2)}H${r2(x0 - t)}l${r2(n)} ${r2(h / 2)}l${r2(-n)} ${r2(h / 2)}H${r2(x0 + 5)}Z`;
  const colaD = `M${r2(x1 - 5)} ${r2(y0 + 3.2)}H${r2(x1 + t)}l${r2(-n)} ${r2(h / 2)}l${r2(n)} ${r2(h / 2)}H${r2(x1 - 5)}Z`;
  const tela = { fill: p.c(color), stroke: p.filete };
  return (
    <>
      <path
        d={`${colaI}${colaD}M${r2(x0)} ${r2(y0)}H${r2(x1)}V${r2(y1)}H${r2(x0)}Z`}
        transform="translate(0 1.6)"
        style={relleno(p.hondo, 0.45)}
      />
      <path d={colaI} strokeWidth={sw} strokeLinejoin="round" style={tela} />
      <path d={colaI} style={relleno("#000", 0.22)} />
      <path d={colaD} strokeWidth={sw} strokeLinejoin="round" style={tela} />
      <path d={colaD} style={relleno("#000", 0.22)} />
      <path
        d={`M${r2(x0)} ${r2(y1)}L${r2(x0 + 5)} ${r2(y1 + 3.2)}V${r2(y1)}ZM${r2(x1)} ${r2(y1)}L${r2(x1 - 5)} ${r2(y1 + 3.2)}V${r2(y1)}Z`}
        style={relleno(p.hondo)}
      />
      <rect x={r2(x0)} y={r2(y0)} width={r2(w)} height={r2(h)} rx={0.8} strokeWidth={sw} style={tela} />
      {p.L ? <rect x={r2(x0 + 1)} y={r2(y0 + 0.9)} width={r2(w - 2)} height={r2(h * 0.38)} style={relleno("#fff", 0.12)} /> : null}
      {texto && p.XL ? (
        <Relieve t={texto} x={cx} y={y0 + h / 2 + fs * 0.36} size={fs * 0.86} p={p} ls={fs * 0.12} peso={800} />
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// SEMANA CUMPLIDA: siete marcas, de lunes a domingo, todas cerradas
// ---------------------------------------------------------------------------

const DIAS = ["L", "M", "X", "J", "V", "S", "D"] as const;

const semana: Escena = {
  arte: (p) => {
    if (!p.L) {
      const paso = 12.6;
      return DIAS.map((_, i) => <circle key={i} cx={r2(60 + (i - 3) * paso)} cy={59} r={4.8} style={relleno(p.cara)} />);
    }
    const paso = 13;
    const r = 5.6;
    const cy = p.XL ? 64 : 59;
    return (
      <>
        {DIAS.map((dia, i) => {
          const x = 60 + (i - 3) * paso;
          return (
            <g key={dia}>
              <circle cx={r2(x)} cy={r2(cy + 0.8)} r={r} style={relleno(p.hondo, 0.6)} />
              <circle cx={r2(x)} cy={cy} r={r} strokeWidth={0.8} style={{ fill: p.cara, stroke: p.filete }} />
              <path
                d={`M${r2(x - 2.5)} ${r2(cy + 0.2)}l1.8 1.9l3.4-3.8`}
                fill="none"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={trazo(p.c("noche"))}
              />
              {p.XL ? <Relieve t={dia} x={x} y={50.5} size={6.6} p={p} peso={800} /> : null}
            </g>
          );
        })}
      </>
    );
  },
};

// ---------------------------------------------------------------------------
// RACHAS: la cifra en relieve; cobre → plata → oro con laurel → platino con
// cinta y tres estrellas → aurora con cinta, 52 remaches y cinco estrellas.
// El metal es el del peldaño (`metalDeInsignia`); el dibujo, el de su escalón.
// ---------------------------------------------------------------------------

function racha(nivel: 1 | 2 | 3 | 4 | 5, cifra: string): Escena {
  return {
    arte: (p) => {
      const L = p.L;
      if (nivel === 1) {
        return (
          <>
            {L ? <circle cx={60} cy={56} r={30.5} fill="none" strokeWidth={0.9} style={trazo(p.filete)} /> : null}
            <Relieve t={cifra} x={60} y={L ? 71.5 : 76} size={L ? 44 : 58} p={p} />
            {p.XL ? <Relieve t="SEMANAS" x={60} y={83.4} size={5.6} p={p} ls={0.9} peso={800} /> : null}
          </>
        );
      }
      if (nivel === 2) {
        return (
          <>
            <circle cx={60} cy={56} r={36} style={relleno(p.cara)} />
            {L ? anillos(60, 56, 36, 1.7, p, 0.38) : null}
            {!p.ciego ? <circle cx={60} cy={56} r={36} style={relleno(p.c("noche"), 0.86)} /> : null}
            {L ? <circle cx={60} cy={56} r={29.2} fill="none" strokeWidth={1} style={trazo(p.filete)} /> : null}
            {L ? remaches(60, 56, 29.2, 8, 1.6, p) : null}
            <Relieve t={cifra} x={60} y={L ? 68.5 : 72} size={L ? 38 : 50} p={p} />
          </>
        );
      }
      if (nivel === 3) {
        return (
          <>
            <circle cx={60} cy={52} r={34} style={relleno(p.cara)} />
            {rayos(60, 52, 34, L ? 64 : 24, p, L ? 0.45 : 0.3)}
            {!p.ciego ? <circle cx={60} cy={52} r={34} style={relleno(p.c("noche"), 0.8)} /> : null}
            {L ? remaches(60, 52, 26.4, 12, 1.25, p) : null}
            <Relieve t={cifra} x={60} y={L ? 62.5 : 66} size={L ? 29 : 40} p={p} ls={-0.5} />
          </>
        );
      }
      return (
        <>
          <circle cx={60} cy={51} r={31} style={relleno(p.c("noche"))} />
          {L ? remaches(60, 51, 26.6, nivel === 5 ? 52 : 26, nivel === 5 ? 0.62 : 0.82, p) : null}
          <circle cx={60} cy={51} r={L ? 23.4 : 21.5} strokeWidth={L ? 1.4 : 2.4} style={{ fill: p.cara, stroke: p.filete }} />
          {rayos(60, 51, 23.4, L ? 56 : 20, p, 0.45)}
          {!p.ciego ? <circle cx={60} cy={51} r={L ? 22.6 : 20.5} style={relleno(p.c("coach"), 0.86)} /> : null}
          <Relieve t={cifra} x={60} y={L ? 60 : 63} size={L ? 25 : 33} p={p} ls={-0.5} />
        </>
      );
    },
    debajo: (p) => {
      if (nivel >= 4) {
        const largo = p.L ? 111 : 112;
        return (
          <>
            {[43, 67].map((x) => {
              const d = `M${x} 64H${x + 10}V${largo}L${x + 5} 106L${x} ${largo}Z`;
              return (
                <g key={x}>
                  <path d={d} transform="translate(0 1.4)" style={relleno(p.hondo, 0.5)} />
                  <path d={d} strokeWidth={p.L ? 0.9 : 2} strokeLinejoin="round" style={{ fill: p.c("coach"), stroke: p.filete }} />
                  {p.L ? <rect x={x + 4} y={64} width={2} height={41} style={relleno(p.c("laton"), 0.95)} /> : null}
                </g>
              );
            })}
            {laurel(60, 51, 40.5, p.L ? 9 : 5, p, 112, 250, p.L ? 1 : 1.5)}
          </>
        );
      }
      if (nivel === 3) return laurel(60, 52, 41, p.L ? 8 : 5, p, 118, 244, p.L ? 0.95 : 1.45);
      return null;
    },
    aro: (p) => {
      if (nivel === 1) return remaches(60, 56, 38.4, 4, p.L ? 1.8 : 2.6, p);
      if (nivel === 2 && p.L) return remaches(60, 56, 38.4, 16, 0.7, p, -78.75);
      return null;
    },
    encima: (p) => {
      if (nivel === 2) return banderola(p, 60, p.L ? 82.5 : 85, p.L ? 58 : 66, p.L ? 11 : 13, "coach", "SEMANAS", 6.6);
      if (nivel === 3) return banderola(p, 60, p.L ? 79 : 81, p.L ? 62 : 70, p.L ? 11 : 13, "coach", "SEMANAS", 6.6);
      if (nivel >= 4) {
        const estrellas: [number, number, number][] =
          nivel === 5
            ? p.L
              ? [
                  [38.5, 21.5, 3.4],
                  [48.5, 15.5, 4.2],
                  [60, 11.5, 5.4],
                  [71.5, 15.5, 4.2],
                  [81.5, 21.5, 3.4],
                ]
              : [
                  [46, 16, 6],
                  [60, 11, 7.4],
                  [74, 16, 6],
                ]
            : p.L
              ? [
                  [48.5, 15.5, 4.2],
                  [60, 11.5, 5.4],
                  [71.5, 15.5, 4.2],
                ]
              : [
                  [46, 16, 6],
                  [60, 11, 7.4],
                  [74, 16, 6],
                ];
        return (
          <>
            {banderola(p, 60, p.L ? 78 : 80, p.L ? 66 : 74, p.L ? 12 : 14, "coach", "SEMANAS", 7)}
            {estrellas.map(([x, y, r]) => (
              <g key={x}>
                <path d={estrella(x, y + 0.8, r)} style={relleno(p.hondo, 0.55)} />
                <path
                  d={estrella(x, y, r)}
                  strokeWidth={p.L ? 0.4 : 0.8}
                  strokeLinejoin="round"
                  style={{ fill: p.cara, stroke: p.hondo }}
                />
              </g>
            ))}
          </>
        );
      }
      return null;
    },
  };
}

// ---------------------------------------------------------------------------
// MES CONSTANTE: la hoja del mes, con los días hechos en esmalte Noche
// ---------------------------------------------------------------------------

/**
 * Una hoja de mes de ejemplo (el dibujo no sabe qué mes fue): empieza en
 * miércoles; en arena, los lunes de descanso y dos días sin hacer. Índices
 * de casilla, contando desde el lunes de la primera fila.
 */
const HUECOS = new Set([7, 14, 21, 28, 12, 25]);

const mes: Escena = {
  arte: (p) => {
    const L = p.L;
    const alto = L ? 24 : 27;
    const cabecera = (
      <>
        <rect x={20} y={20} width={80} height={alto} style={relleno(p.c("noche"))} />
        <path d={`M20 ${20 + alto}H100`} strokeWidth={L ? 1.1 : 2.2} style={trazo(p.filete)} />
        {[39, 81].map((x) => (
          <ellipse key={x} cx={x} cy={L ? 31 : 32} rx={L ? 2.6 : 3.6} ry={L ? 1.9 : 2.6} style={relleno(p.hondo)} />
        ))}
      </>
    );
    if (!L) {
      return (
        <>
          {cabecera}
          {[0, 1, 2].flatMap((f) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${f}${c}`}
                x={31.5 + c * 15}
                y={54 + f * 14.5}
                width={11}
                height={10.5}
                rx={2}
                strokeWidth={1.6}
                style={{ fill: p.c(f === 1 && c === 2 ? "arena" : "noche"), stroke: p.filete }}
              />
            )),
          )}
        </>
      );
    }
    const desfase = 2;
    const pasoX = 8.35;
    const pasoY = 9.3;
    const lado = 6.3;
    return (
      <>
        {cabecera}
        {p.XL
          ? DIAS.map((d, i) => <Relieve key={d} t={d} x={30.8 + i * pasoX + lado / 2} y={41.6} size={5.4} p={p} peso={800} />)
          : null}
        <path d="M30 47.3H90" strokeWidth={0.9} strokeDasharray=".9 1.6" style={trazo(p.c("arena"))} />
        {Array.from({ length: 31 }, (_, k) => {
          const i = k + desfase;
          const x = 30.8 + (i % 7) * pasoX;
          const y = 51.2 + Math.floor(i / 7) * pasoY;
          return (
            <rect
              key={k}
              x={r2(x)}
              y={r2(y)}
              width={lado}
              height={lado}
              rx={1.4}
              strokeWidth={0.7}
              style={{ fill: p.c(HUECOS.has(i) ? "arena" : "noche"), stroke: p.filete }}
            />
          );
        })}
      </>
    );
  },
  encima: (p) => {
    const L = p.L;
    return [39, 81].map((x) => {
      const d = L ? `M${x - 2.4} 31V17.5a2.4 2.4 0 0 1 4.8 0V24` : `M${x - 3} 32V16a3 3 0 0 1 6 0V24`;
      return (
        <g key={x}>
          <path d={d} transform="translate(.6 1)" fill="none" strokeWidth={L ? 2.4 : 3.4} strokeLinecap="round" style={trazo(p.hondo, 0.55)} />
          <path d={d} fill="none" strokeWidth={L ? 2.2 : 3.2} strokeLinecap="round" style={trazo(p.cara)} />
          {L ? <path d={`M${x - 2.9} 18.5V27`} strokeWidth={0.6} strokeLinecap="round" style={trazo(p.luz, 0.9)} /> : null}
        </g>
      );
    });
  },
};

// ---------------------------------------------------------------------------
// LA VUELTA: un camino que sube entre colinas hacia el sol que sale (el amanecer)
// ---------------------------------------------------------------------------

const vuelta: Escena = {
  arte: (p) => {
    const L = p.L;
    const sw = L ? 1.1 : 2;
    const cx = 60;
    const cy = 78;
    let rayosDelSol = "";
    if (L) {
      for (let i = 0; i < 9; i++) {
        const [x0, y0] = polar(cx, cy, 22, 198 + i * 18);
        const [x1, y1] = polar(cx, cy, 29.5, 198 + i * 18);
        rayosDelSol += `M${r2(x0)} ${r2(y0)}L${r2(x1)} ${r2(y1)}`;
      }
    }
    const camino = L
      ? "M44 104C50 98 66 95 63.5 89.5C61.5 85.5 59 83 61 79.5L62.8 79.5C62 82.5 64 84.5 67.2 88C72 93.5 68 99 77 104Z"
      : "M40 104C48 98 68 94 63 88C60 84.5 59 82.5 60.6 80L63.4 80C63 83 65 85 68.5 88C74 94 70 99 80 104Z";
    return (
      <>
        <rect x={0} y={0} width={120} height={120} style={relleno(p.ciego ? p.c("papel") : p.cielo)} />
        <circle cx={cx} cy={cy} r={33} strokeWidth={sw} style={{ fill: p.c("arena"), stroke: p.filete }} />
        {L ? <path d={rayosDelSol} strokeWidth={1.7} strokeLinecap="round" style={trazo(p.filete)} /> : null}
        <circle cx={cx} cy={cy} r={L ? 19 : 22} strokeWidth={sw} style={{ fill: p.c("laton"), stroke: p.filete }} />
        <circle cx={cx} cy={cy} r={L ? 14 : 16} strokeWidth={sw} style={{ fill: p.cara, stroke: p.filete }} />
        {L ? (
          <path
            d="M18 82C28 70 40 68 52 76C58 80 64 82 74 82H104V110H18Z"
            strokeWidth={sw}
            style={{ fill: p.c("coach"), stroke: p.filete }}
          />
        ) : null}
        <path
          d={`M18 ${L ? 92 : 88}C34 86 50 83 62 80C76 76 88 70 104 ${L ? 72 : 74}V110H18Z`}
          strokeWidth={sw}
          style={{ fill: p.c("ladera"), stroke: p.filete }}
        />
        <path d={camino} strokeWidth={sw} strokeLinejoin="round" style={{ fill: p.c("papel"), stroke: p.filete }} />
        {L ? (
          <path
            d="M60.5 104C60 99 68.5 95.8 65.6 89.6C63.6 85.6 61.4 83.5 61.9 80.5"
            fill="none"
            strokeWidth={0.9}
            strokeDasharray="2.2 2.2"
            style={trazo(p.c("noche"))}
          />
        ) : null}
      </>
    );
  },
};

// ---------------------------------------------------------------------------
// AGUA CONSTANTE: la piscina desde arriba, corcheras y la ola que entra
// ---------------------------------------------------------------------------

const agua: Escena = {
  arte: (p) => {
    const L = p.L;
    const sw = L ? 0.8 : 1.6;
    if (!L) {
      const flotadores: ReactNode[] = [];
      for (let i = 0, y = 27; y < 92; i++, y += 8) {
        flotadores.push(
          <circle key={i} cx={60} cy={y} r={3.6} strokeWidth={sw} style={{ fill: p.c(i % 3 === 0 ? "laton" : "papel"), stroke: p.filete }} />,
        );
      }
      return (
        <>
          {[36, 84].map((x) => (
            <rect key={x} x={x - 2.8} y={30} width={5.6} height={60} style={relleno(p.c("noche"), 0.35)} />
          ))}
          {flotadores}
          <path
            d="M14 90C26 80 38 82 48 88C58 94 70 84 80 82C90 80 98 86 106 88V110H14Z"
            strokeWidth={2}
            style={{ fill: p.c("agua"), stroke: p.filete }}
          />
        </>
      );
    }
    const flotadores: ReactNode[] = [];
    for (const x of [40.7, 60, 79.3]) {
      for (let i = 0, y = 26; y < 96; i++, y += 5.3) {
        flotadores.push(
          <circle
            key={`${x}-${i}`}
            cx={x}
            cy={r2(y)}
            r={2.25}
            strokeWidth={sw}
            style={{ fill: p.c(i % 6 < 2 ? "laton" : "papel"), stroke: p.filete }}
          />,
        );
      }
    }
    return (
      <>
        <path
          d="M27 40q2.5-1.6 5 0t5 0M70 32q2.5-1.6 5 0t5 0M44 66q2.5-1.6 5 0t5 0M83 58q2.5-1.6 5 0t5 0M26 74q2.5-1.6 5 0t5 0"
          fill="none"
          strokeWidth={0.9}
          strokeLinecap="round"
          style={trazo(p.c("agua"), 0.85)}
        />
        {[31, 50.3, 69.7, 89].map((x) => (
          <g key={x}>
            <rect x={r2(x - 1.4)} y={36} width={2.8} height={50} style={relleno(p.c("noche"), 0.32)} />
            <rect x={r2(x - 4)} y={36} width={8} height={2.8} style={relleno(p.c("noche"), 0.32)} />
          </g>
        ))}
        {flotadores}
        <path
          d="M14 92C24 84 34 84 42 89C50 94 58 92 66 86C74 80 86 82 92 87C96 90 100 91 106 89V110H14Z"
          strokeWidth={1.1}
          style={{ fill: p.c("agua"), stroke: p.filete }}
        />
        <path
          d="M20 91.5C27 87 34 87.5 40 91M68 87.5C75 83 84 84 90 88.5"
          fill="none"
          strokeWidth={1.6}
          strokeLinecap="round"
          style={trazo(p.c("papel"))}
        />
      </>
    );
  },
};

// ---------------------------------------------------------------------------
// META DEL GRUPO: una cordada. Tres figuras (nado, bici, carrera) en lo alto
// de la misma loma, atadas por una cuerda de latón con un nudo en cada
// cintura. Sin aros: los entrelazados recuerdan al símbolo olímpico.
// ---------------------------------------------------------------------------

const meta: Escena = {
  arte: (p) => {
    const L = p.L;
    const sw = L ? 1.1 : 2;
    const alto = L ? 20 : 22;
    const colores: Esmalte[] = ["natacion", "ciclismo", "carrera"];
    // La loma: una curva suave, sin pendiente que cruce la pieza.
    const loma = L ? { y0: 87, cima: 75 } : { y0: 92, cima: 78 };
    // La altura de la loma en x (la cuadrática de abajo, con su control en el centro).
    const sueloEn = (x: number) => {
      const t = (x - 14) / 92;
      return loma.y0 + 4 * t * (1 - t) * (loma.cima - loma.y0);
    };
    const xs = L ? [37, 60, 83] : [36, 60, 84];
    const cuerpo = L ? { w: 8, h: 16, cabeza: 4.3, hueco: 1.4 } : { w: 11, h: 20, cabeza: 5.6, hueco: 1.6 };
    const pies = xs.map((x) => [x, sueloEn(x)] as const);
    const cintura = (i: number): [number, number] => [pies[i][0], pies[i][1] - cuerpo.h * 0.5];
    // La cuerda: entra por la izquierda, cuelga entre cintura y cintura y sale por la derecha.
    const comba = L ? 4 : 3.5;
    const [ax, ay] = cintura(0);
    const [zx, zy] = cintura(2);
    let cuerda = `M${r2(ax - 13)} ${r2(ay + 9)}Q${r2(ax - 6)} ${r2(ay + 1)} ${r2(ax)} ${r2(ay)}`;
    for (let i = 0; i < 2; i++) {
      const [x0, y0] = cintura(i);
      const [x1, y1] = cintura(i + 1);
      cuerda += `Q${r2((x0 + x1) / 2)} ${r2((y0 + y1) / 2 + comba * 2)} ${r2(x1)} ${r2(y1)}`;
    }
    cuerda += `Q${r2(zx + 6)} ${r2(zy + 1)} ${r2(zx + 13)} ${r2(zy + 9)}`;
    return (
      <>
        <rect x={20} y={16} width={80} height={alto} style={relleno(p.c("arena"))} />
        <path d={`M20 ${16 + alto}H100`} strokeWidth={L ? 1.1 : 2.2} style={trazo(p.filete)} />
        {p.XL ? (
          <text x={60} y={32.6} textAnchor="middle" fontSize={7.4} fontWeight={800} letterSpacing={1.6} className={p.letra} style={relleno(p.c("noche"))}>
            GRUPO
          </text>
        ) : L ? (
          [49, 60, 71].map((x) => (
            <path key={x} d={estrella(x, 26.6, 3.4)} strokeWidth={0.6} strokeLinejoin="round" style={{ fill: p.c("noche"), stroke: p.filete }} />
          ))
        ) : null}
        {L
          ? ([
              [31, 45, 1.8],
              [89, 43, 2.2],
              [74, 52, 1.2],
              [46, 54, 1.1],
            ] as const).map(([x, y, r]) => <path key={x} d={destello(x, y, r)} style={relleno(p.cara)} />)
          : null}
        <path
          d={`M14 ${loma.y0}Q60 ${2 * loma.cima - loma.y0} 106 ${loma.y0}V112H14Z`}
          strokeWidth={sw}
          style={{ fill: p.c("coach"), stroke: p.filete }}
        />
        {pies.map(([x, y], i) => (
          <g key={x}>
            <rect
              x={r2(x - cuerpo.w / 2)}
              y={r2(y - cuerpo.h)}
              width={cuerpo.w}
              height={cuerpo.h}
              rx={cuerpo.w / 2}
              strokeWidth={L ? 0.9 : 1.6}
              style={{ fill: p.c(colores[i]), stroke: p.filete }}
            />
            <circle
              cx={x}
              cy={r2(y - cuerpo.h - cuerpo.hueco - cuerpo.cabeza)}
              r={cuerpo.cabeza}
              strokeWidth={L ? 0.9 : 1.6}
              style={{ fill: p.c("papel"), stroke: p.filete }}
            />
          </g>
        ))}
        <path d={cuerda} transform="translate(.5 1)" fill="none" strokeWidth={L ? 2 : 3.4} strokeLinecap="round" style={trazo(p.hondo, 0.6)} />
        <path d={cuerda} fill="none" strokeWidth={L ? 1.8 : 3.2} strokeLinecap="round" style={trazo(p.cara)} />
        {L
          ? [0, 1, 2].map((i) => {
              const [x, y] = cintura(i);
              return (
                <g key={i}>
                  <circle cx={r2(x)} cy={r2(y + 0.5)} r={2.6} style={relleno(p.hondo, 0.6)} />
                  <circle cx={r2(x)} cy={r2(y)} r={2.6} strokeWidth={0.5} style={{ fill: p.cara, stroke: p.hondo }} />
                  <circle cx={r2(x - 0.8)} cy={r2(y - 0.9)} r={0.9} style={relleno(p.luz, 0.9)} />
                </g>
              );
            })
          : null}
      </>
    );
  },
};

// ---------------------------------------------------------------------------
// MES RÉCORD: la cumbre de noche, la senda y la bandera arriba
// ---------------------------------------------------------------------------

const record: Escena = {
  arte: (p) => {
    const L = p.L;
    const sw = L ? 1.1 : 2;
    const fy = L ? 27 : 23;
    const brillos: [number, number, number][] = [
      [38, 46, 2.4],
      [80, 36, 2],
      [87, 58, 1.5],
      [31, 63, 1.4],
      [72, 26, 1.2],
    ];
    return (
      <>
        {L ? brillos.map(([x, y, r]) => <path key={x} d={destello(x, y, r)} style={relleno(p.cara)} />) : null}
        <path
          d={`M14 ${L ? 92 : 96}L30 ${L ? 72 : 78}L38 78L48 66L62 86V110H14Z`}
          strokeWidth={sw}
          strokeLinejoin="round"
          style={{ fill: p.c("ladera"), stroke: p.filete }}
        />
        <path d={`M76 110L92 ${L ? 80 : 84}L108 94V110Z`} strokeWidth={sw} strokeLinejoin="round" style={{ fill: p.c("ladera"), stroke: p.filete }} />
        <path d={`M26 110L60 ${L ? 46 : 44}L94 110Z`} strokeWidth={sw} strokeLinejoin="round" style={{ fill: p.c("coach"), stroke: p.filete }} />
        <path d={`M60 ${L ? 46 : 44}L94 110H70L66 84L70 70Z`} style={relleno(p.c("sombra"), 0.85)} />
        {L ? (
          <path
            d="M60 46L70.5 65.8C68 64 66.5 63.2 64.6 64.8C63 66.2 61.6 66.6 60 64.8C58.4 63 56.8 63.6 55.2 65C53.6 66.4 51.8 65.6 49.6 65.6Z"
            strokeWidth={1}
            strokeLinejoin="round"
            style={{ fill: p.c("papel"), stroke: p.filete }}
          />
        ) : (
          <path
            d="M60 44L72.5 67.5C69 65.5 66 66 63 68.5C61 66 58 66 56 68.5C53 66 50 66.5 47.5 67.5Z"
            strokeWidth={2}
            strokeLinejoin="round"
            style={{ fill: p.c("papel"), stroke: p.filete }}
          />
        )}
        {L ? (
          <path
            d="M48 103C64 99 64 95 56 91.5C48 88 52 82.5 61 79.5C68 77 65 72.5 60.5 69.5"
            fill="none"
            strokeWidth={1.2}
            strokeLinecap="round"
            strokeDasharray=".2 2.6"
            style={trazo(p.cara)}
          />
        ) : null}
        <path d={`M60 ${L ? 46.5 : 45}V${fy}`} strokeWidth={L ? 1.5 : 2.6} strokeLinecap="round" style={trazo(p.cara)} />
        {L ? (
          <path
            d={`M60.8 ${fy + 0.5}C66 ${fy - 1.2} 70 ${fy + 2.6} 77 ${fy + 0.8}L74.6 ${fy + 5.4}L77 ${fy + 10}C70 ${fy + 11.8} 66 ${fy + 8} 60.8 ${fy + 9.6}Z`}
            strokeWidth={0.9}
            strokeLinejoin="round"
            style={{ fill: p.c("laton"), stroke: p.filete }}
          />
        ) : (
          <path
            d={`M61 ${fy}C67 ${fy - 1.6} 72 ${fy + 3} 80 ${fy + 1}L77 ${fy + 6.5}L80 ${fy + 12}C72 ${fy + 14} 67 ${fy + 9.4} 61 ${fy + 11}Z`}
            strokeWidth={1.8}
            strokeLinejoin="round"
            style={{ fill: p.c("laton"), stroke: p.filete }}
          />
        )}
        {L ? <circle cx={60} cy={fy - 0.6} r={1.4} style={relleno(p.cara)} /> : null}
      </>
    );
  },
};

// ---------------------------------------------------------------------------
// PRIMERA DISTANCIA: el dorsal. El deporte se lee tres veces: el color de la
// banda (su disciplina), el borde de la banda (ola en nado, dientes de plato
// en bici, recto en carrera) y, desde 120 px, su icono.
// ---------------------------------------------------------------------------

const NOMBRE_DE_BANDA: Record<DeporteDeHito, string> = { natacion: "NADO", carrera: "CARRERA", ciclismo: "BICI" };

/** El borde inferior de la banda, desde (110, y) hacia la izquierda hasta (10, y), en relativo. */
function bordeDeBanda(deporte: DeporteDeHito | null, L: boolean): string {
  if (deporte === "natacion") {
    const a = L ? 1.7 : 2.6;
    const n = L ? 7 : 5;
    const paso = 100 / n;
    let d = "";
    for (let i = 0; i < n; i++) d += `q${r2(-paso / 4)} ${a} ${r2(-paso / 2)} 0t${r2(-paso / 2)} 0`;
    return d;
  }
  if (deporte === "ciclismo") {
    const n = L ? 14 : 8;
    const paso = 100 / n;
    const a = L ? 2 : 3;
    let d = "";
    for (let i = 0; i < n; i++) d += `l${r2(-paso / 2)} ${a}l${r2(-paso / 2)} ${-a}`;
    return d;
  }
  return "h-100";
}

/** Ancho aproximado de una cifra de Schibsted a 900, en em. */
const anchoDeCifra = (t: string) => [...t].reduce((s, ch) => s + (ch === "," ? 0.3 : 0.64), 0);

const dorsal: Escena = {
  arte: (p) => {
    const L = p.L;
    const { deporte, km } = p.dorsal;
    const y = L ? 46.5 : 53;
    const borde = bordeDeBanda(deporte, L);
    const banda = `M10 20H110V${r2(y)}${borde}Z`;
    const canto = `M110 ${r2(y)}${borde}`;
    const sizeL = km ? Math.min(34, 60 / anchoDeCifra(km)) : 0;
    const sizeS = km ? Math.min(42, 74 / anchoDeCifra(km)) : 0;
    return (
      <>
        <path d={banda} style={relleno(p.c(deporte ?? "laton"))} />
        <path
          d={canto}
          fill="none"
          strokeWidth={L ? 1.1 : 2.2}
          strokeLinejoin="round"
          style={trazo(p.filete)}
        />
        {L && deporte ? (
          <g transform="translate(21 33.6) scale(.52)">
            <path
              d={pathDeIcono(deporte)}
              fill="none"
              strokeWidth={3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={trazo(p.c("noche"))}
            />
          </g>
        ) : null}
        {p.XL && deporte ? (
          <text x={97} y={43} textAnchor="end" fontSize={6} fontWeight={800} letterSpacing={0.8} className={p.letra} style={relleno(p.c("noche"))}>
            {NOMBRE_DE_BANDA[deporte]}
          </text>
        ) : null}
        {km && L ? (
          <text
            x={60}
            y={80}
            textAnchor="middle"
            fontSize={r2(sizeL)}
            fontWeight={900}
            letterSpacing={-0.6}
            className={p.letra}
            strokeWidth={1.2}
            paintOrder="stroke"
            style={{ fill: p.c("noche"), stroke: p.filete }}
          >
            {km}
            <tspan fontSize={9} fontWeight={800} dx={1.4} letterSpacing={0.4}>
              KM
            </tspan>
          </text>
        ) : null}
        {km && !L ? (
          <text
            x={60}
            y={r2(Math.min(86, 66 + sizeS * 0.38))}
            textAnchor="middle"
            fontSize={r2(sizeS)}
            fontWeight={900}
            letterSpacing={-0.8}
            className={p.letra}
            style={relleno(p.c("noche"))}
          >
            {km}
          </text>
        ) : null}
        {L ? <path d="M21 85.4H99" strokeWidth={0.7} strokeDasharray=".8 1.7" style={trazo(p.c("ladera"), 0.6)} /> : null}
      </>
    );
  },
  encima: (p) => {
    if (!p.L) {
      return [
        [17.5, 33.5],
        [102.5, 33.5],
        [17.5, 87.5],
        [102.5, 87.5],
      ].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={2.6} strokeWidth={0.8} style={{ fill: p.caraOro, stroke: p.hondoOro }} />);
    }
    return (
      <>
        {imperdible(15.5, 28.6, 1, p)}
        {imperdible(104.5, 28.6, -1, p)}
        {imperdible(15.5, 93.6, 1, p)}
        {imperdible(104.5, 93.6, -1, p)}
      </>
    );
  },
};

/** El imperdible de latón: capuchón, dos alambres y el muelle; `dir` 1 apunta a la derecha. */
function imperdible(x: number, y: number, dir: 1 | -1, p: Pincel): ReactNode {
  const k = 0.86;
  const pieza = (cara: string, hondo: string, luz: string, sombra: boolean) => (
    <>
      <path d="M4 -1.7H17.2M4 1.9H16.6" strokeWidth={1.25} strokeLinecap="round" style={trazo(cara)} />
      <circle cx={18.4} cy={0.1} r={2.45} fill="none" strokeWidth={1.25} style={trazo(cara)} />
      <circle cx={18.4} cy={0.1} r={0.9} style={relleno(cara)} />
      <rect x={-1.6} y={-3.3} width={6.4} height={6.6} rx={2.6} strokeWidth={sombra ? 0 : 0.45} style={{ fill: cara, stroke: hondo }} />
      {sombra ? null : <path d="M-.2 -2H3.2" strokeWidth={0.7} strokeLinecap="round" style={trazo(luz, 0.95)} />}
    </>
  );
  return (
    <g key={`${x}-${y}`}>
      <g transform={`translate(${r2(x + 0.6)} ${r2(y + 0.9)}) scale(${dir * k} ${k})`} opacity={0.42}>
        {pieza(p.hondoOro, p.hondoOro, p.luzOro, true)}
      </g>
      <g transform={`translate(${r2(x)} ${r2(y)}) scale(${dir * k} ${k})`}>{pieza(p.caraOro, p.hondoOro, p.luzOro, false)}</g>
    </g>
  );
}


// ---------------------------------------------------------------------------
// DESNIVEL: la cumbre al anochecer en el color de su deporte (verde carrera,
// naranja bici), casquete de nieve y los metros de D+ debajo. El metal sube
// con el hito (cobre 500 · plata 1000 · oro 2000+): ver `metalDeInsignia`.
// ---------------------------------------------------------------------------

const desnivel: Escena = {
  arte: (p) => {
    const L = p.L;
    const { deporte, metros } = p.desnivel;
    const sw = L ? 1.1 : 2;
    const texto = metros ? `+${metros}` : "";
    const ancho = texto ? anchoDeCifra(texto.replace("+", "")) + 0.6 : 1;
    const mes = p.desnivel.mes;
    const size = texto ? Math.min(L ? (mes ? 20 : 23) : 28, 48 / ancho) : 0;
    const monte = p.c(deporte ?? "coach");
    return (
      <>
        {L
          ? [
              [38, 30, 1.8],
              [84, 28, 1.5],
              [90, 50, 1.2],
              [30, 46, 1.2],
            ].map(([x, y, r]) => <path key={x} d={destello(x!, y!, r!)} style={relleno(p.cara)} />)
          : null}
        <path d="M14 70L33 50L44 61L52 54V74H14Z" strokeWidth={sw} strokeLinejoin="round" style={{ fill: p.c("ladera"), stroke: p.filete }} />
        <path d="M70 74L88 52L106 70V74Z" strokeWidth={sw} strokeLinejoin="round" style={{ fill: p.c("ladera"), stroke: p.filete }} />
        <path d="M26 74L60 30L94 74Z" strokeWidth={sw} strokeLinejoin="round" style={{ fill: monte, stroke: p.filete }} />
        <path d="M60 30L94 74H72L66 58L70 46Z" style={relleno(p.c("sombra"), 0.45)} />
        <path
          d={L ? "M60 30L69 41.7C66 40.4 64.4 41.4 62.4 43C60.6 41.2 58.6 41.2 56.8 43C55 41.4 53 40.6 51 41.7Z" : "M60 30L71 44.5C67 43 64.5 44 62 46C60 44 58 44 56 46C53.5 44 51 43 49 44.5Z"}
          strokeWidth={L ? 0.9 : 1.8}
          strokeLinejoin="round"
          style={{ fill: p.c("papel"), stroke: p.filete }}
        />
        <path d="M14 74H106" strokeWidth={L ? 0.9 : 1.6} style={trazo(p.filete, 0.9)} />
        {texto ? (
          <text
            x={60}
            y={L ? (mes ? 91 : 94) : 96}
            textAnchor="middle"
            fontSize={r2(size)}
            fontWeight={900}
            letterSpacing={-0.5}
            className={p.letra}
            style={relleno(p.c("papel"))}
          >
            {texto}
            {L && !mes ? (
              <tspan fontSize={9} fontWeight={800} dx={1.2} letterSpacing={0.4}>
                M
              </tspan>
            ) : null}
          </text>
        ) : null}
        {p.desnivel.mes && L ? (
          <text x={60} y={98} textAnchor="middle" fontSize={5} fontWeight={800} letterSpacing={0.8} className={p.letra} style={relleno(p.c("arena"))}>
            M AL MES
          </text>
        ) : null}
        {p.XL && deporte && !p.desnivel.mes ? (
          <text x={60} y={84} textAnchor="middle" fontSize={5.4} fontWeight={800} letterSpacing={0.9} className={p.letra} style={relleno(p.c("arena"))}>
            {deporte === "ciclismo" ? "D+ EN BICI" : "D+ CORRIENDO"}
          </text>
        ) : null}
      </>
    );
  },
};

// ---------------------------------------------------------------------------
// EMBLEMA: la escena de los logros (salida larga, gran fondo, brick, triatleta,
// aniversario, sesiones, alba/noche, días seguidos, animador, km del año). Un
// adorno arriba (la pastilla del deporte con su icono, el sol o la luna, o una
// estrella de latón), la cifra grande y el rótulo debajo. Todo relativo a la
// caja de la silueta. El metal sube con el escalón (`metalDeInsignia`).
// ---------------------------------------------------------------------------

const emblema: Escena = {
  arte: (p) => {
    const L = p.L;
    const { numero, rotulo, deporte, icono } = p.emblema;
    const { x, y, w, h } = p.caja;
    const cx = x + w / 2;
    const tinta = p.campo === "noche" ? p.c("papel") : p.c("noche");
    const yOrn = y + h * 0.27;
    const yNum = y + h * 0.69;
    const yRot = y + h * (h >= 88 ? 0.81 : 0.84);
    const anchoMax = w * 0.62;
    const size = numero ? Math.min(L ? 26 : 32, h * 0.34, anchoMax / (anchoDeCifra(numero.replace(".", ",")) + 0.2)) : 0;
    const orn = deporte ? (
      <>
        <circle cx={cx} cy={yOrn} r={L ? 9 : 11} style={relleno(p.c(deporte === "fuerza" ? "laton" : deporte))} />
        {L ? (
          <g transform={`translate(${r2(cx - 7)} ${r2(yOrn - 7)}) scale(.58)`}>
            <path d={pathDeIcono(deporte)} fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={trazo(p.c("noche"))} />
          </g>
        ) : null}
      </>
    ) : icono === "sol" ? (
      <>
        <circle cx={cx} cy={yOrn} r={L ? 4.6 : 6} style={relleno(p.c("laton"))} />
        {L
          ? Array.from({ length: 8 }, (_, i) => {
              const [x1, y1] = polar(cx, yOrn, 7, i * 45);
              const [x2, y2] = polar(cx, yOrn, 10, i * 45);
              return <path key={i} d={`M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`} strokeWidth={1.6} strokeLinecap="round" style={trazo(p.c("laton"))} />;
            })
          : null}
      </>
    ) : icono === "luna" ? (
      <path
        d={`M${r2(cx + 3)} ${r2(yOrn - 8)}A8.4 8.4 0 1 0 ${r2(cx + 8)} ${r2(yOrn + 4)}A6.6 6.6 0 0 1 ${r2(cx + 3)} ${r2(yOrn - 8)}Z`}
        style={relleno(p.c("laton"))}
      />
    ) : h < 62 ? null : (
      <path d={estrella(cx, yOrn, L ? 8 : 10)} strokeWidth={L ? 0.8 : 1.4} strokeLinejoin="round" style={{ fill: p.c("laton"), stroke: p.filete }} />
    );
    return (
      <>
        {orn}
        {numero ? (
          <text
            x={cx}
            y={r2(yNum)}
            textAnchor="middle"
            fontSize={r2(size)}
            fontWeight={900}
            letterSpacing={-0.6}
            className={p.letra}
            style={relleno(tinta)}
          >
            {numero}
          </text>
        ) : null}
        {rotulo && L ? (
          <text
            x={cx}
            y={r2(yRot)}
            textAnchor="middle"
            fontSize={r2(Math.min(6.6, (w * (h >= 88 ? 0.5 : 0.7)) / (rotulo.length * 0.78)))}
            fontWeight={800}
            letterSpacing={0.8}
            className={p.letra}
            style={relleno(tinta, 0.85)}
          >
            {rotulo}
          </text>
        ) : null}
      </>
    );
  },
};

export const ESCENAS: Record<ClaveInsignia, Escena> = {
  semana_cumplida: semana,
  racha_4: racha(1, "4"),
  racha_8: racha(2, "8"),
  racha_12: racha(3, "12"),
  racha_16: racha(3, "16"),
  racha_26: racha(4, "26"),
  racha_52: racha(5, "52"),
  mes_constante: mes,
  vuelta,
  agua_constante: agua,
  meta_del_grupo: meta,
  primera_distancia: dorsal,
  mes_record: record,
  desnivel,
  salida_larga: emblema,
  gran_fondo: emblema,
  brick: emblema,
  triatleta: emblema,
  aniversario: emblema,
  sesiones: emblema,
  horario: emblema,
  racha_dias: emblema,
  animador: emblema,
  km_anio: emblema,
  desnivel_mes: desnivel,
  // Metas del mes del grupo: el emblema (mes, META/RÉCORD y disco del deporte).
  meta_mes_total: emblema,
  meta_mes_natacion: emblema,
  meta_mes_ciclismo: emblema,
  meta_mes_carrera: emblema,
  meta_mes_fuerza: emblema,
  record_grupo_total: emblema,
  record_grupo_natacion: emblema,
  record_grupo_ciclismo: emblema,
  record_grupo_carrera: emblema,
  record_grupo_fuerza: emblema,
};

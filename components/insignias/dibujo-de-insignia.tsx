import type { ReactNode, Ref } from "react";

import type { ClaveInsignia } from "@/lib/grupo-social/insignias";
import { marca } from "@/marcas";

import { desnivelDe, dorsalDe, emblemaDe, FICHAS, metalDeInsignia, nombreDeInsignia, type DetalleDeInsignia } from "./catalogo";
import { ESCENAS, type NivelDeDetalle, type Pincel } from "./escenas";
import { destello, FORMAS, r2, retranqueo } from "./formas";
import { ESMALTES, esmalte, LUZ_DORADA, METALES, SOMBRA_DE_CONTACTO, type Metal } from "./materiales";
import styles from "./insignias.module.css";

/**
 * UNA INSIGNIA de Nexo: un pin de esmalte duro dibujado en SVG. Metal con
 * bisel, campo de esmalte rehundido entre filetes y una escena propia por
 * pieza; la silueta dice la familia y el metal, su nivel en la escalera
 * (cobre · plata · oro · platino · aurora, `metalDeInsignia`).
 *
 *  · `tamano`   36 (tablón: silueta, color y cifra), 120 (vitrina) o 200
 *               (hoja de detalle, desbloqueo). Cada uno con su nivel de detalle.
 *  · `estado`   «bloqueada»: relieve en metal mate, y el esmalte sube desde
 *               abajo según `progreso` (0-1).
 *  · `veces`    cuántas veces se ha ganado; desde 2, una pastilla «×N» (no a
 *               36 px, donde no se lee: queda en el nombre accesible).
 *  · `desbloqueo`  la celebración al ganarla (sello y destello dorado), una
 *               vez al montarse; quien la pinta le cambia la `key` para repetir.
 *  · `nombre`   el nombre accesible; por defecto, el del catálogo.
 *
 * `role="img"` con su nombre (y «bloqueada, 62 %» o «3 veces» si toca).
 *
 * SOLO EL DIBUJO: sin hooks ni «use client», así que lo pinta el servidor o el
 * navegador. Quien lo usa le da un `id` único en la página: los degradados y
 * recortes de cada pin cuelgan de él, para que dos insignias no se pisen.
 *
 *  · `insignia.tsx`, su envoltura de cliente: pone el `id` y la celebración del
 *    desbloqueo. La usa la sección Grupo (vitrina 120, feed 36, hoja 200).
 *  · «Lo último» de «Hoy» (`components/hoy/lo-ultimo.tsx`) lo pinta en el
 *    servidor: el catálogo, las escenas y los materiales no viajan al
 *    navegador para dibujar una medalla de 36 px (JS-06, 26-dic-2026).
 *
 * Las piezas: `catalogo.ts` (qué se dibuja), `escenas.tsx` (cada escena),
 * `formas.ts` (siluetas) y `materiales.ts`.
 */

export type TamanoDeInsignia = "36" | "120" | "200";
export type EstadoDeInsignia = "ganada" | "bloqueada";

export interface InsigniaProps {
  clave: ClaveInsignia;
  /** Lo que pinta el dibujo: el de `detalleDeInsignia(clave, periodo)` (`catalogo.ts`). */
  detalle?: DetalleDeInsignia;
  tamano?: TamanoDeInsignia;
  estado?: EstadoDeInsignia;
  /** Fracción ya hecha de una bloqueada (0-1). */
  progreso?: number;
  veces?: number;
  desbloqueo?: boolean;
  nombre?: string;
  className?: string;
}

const NIVEL: Record<TamanoDeInsignia, NivelDeDetalle> = { "36": "s", "120": "l", "200": "xl" };

/** Las chispas del desbloqueo, en fracciones de la caja: [x, y, radio, retardo ms]. */
const CHISPAS: readonly [number, number, number, number][] = [
  [0.86, 0, 4.2, 0],
  [0, 0.5, 3, 160],
  [0.62, 1, 2.6, 300],
];

export function DibujoDeInsignia({
  id,
  ref,
  clave,
  detalle,
  tamano = "120",
  estado = "ganada",
  progreso = 0,
  veces,
  desbloqueo = false,
  nombre,
  className,
}: InsigniaProps & {
  /** Único en la página, y con lo que admite un `id` dentro de `url(#…)`. */
  id: string;
  ref?: Ref<SVGSVGElement>;
}) {
  const ficha = FICHAS[clave];
  const escena = ESCENAS[clave];
  const lod = NIVEL[tamano];
  const L = lod !== "s";
  const bloqueada = estado === "bloqueada";
  const metal: Metal = bloqueada ? "mate" : metalDeInsignia(clave, detalle, veces);
  const m = METALES[metal];
  const p01 = Math.max(0, Math.min(1, Number.isFinite(progreso) ? progreso : 0));

  // Aro → bisel → campo: la misma silueta, retranqueada.
  const R1 = L ? 3 : 5.6;
  const R2 = L ? 5.4 : 8.4;
  const silueta = (k: number) => FORMAS[ficha.forma](retranqueo(ficha.caja, k));
  const fuera = silueta(0);
  const campo = silueta(R2);
  const cajaCampo = retranqueo(ficha.caja, R2);
  const nivelDelEsmalte = cajaCampo.y + cajaCampo.h * (1 - p01);

  const url = (s: string) => `url(#${id}-${s})`;
  const pincel = (ciego: boolean): Pincel => {
    const oro = ciego ? null : METALES.oro;
    return {
      lod,
      L,
      XL: lod === "xl",
      ciego,
      c: (e) => esmalte(e, ciego),
      filete: url("filete"),
      cara: url("cara"),
      hondo: m.hondo,
      luz: m.luz,
      caraOro: oro ? url("cara-oro") : url("cara"),
      hondoOro: oro ? oro.hondo : m.hondo,
      luzOro: oro ? oro.luz : m.luz,
      cielo: url("cielo"),
      dorsal: dorsalDe(detalle),
      desnivel: desnivelDe(detalle),
      emblema: emblemaDe(detalle),
      campo: ficha.campo,
      caja: ficha.caja,
      letra: styles.letra,
    };
  };
  const enCiego = pincel(bloqueada);
  const enColor = bloqueada && p01 > 0 ? pincel(false) : null;

  const etiqueta =
    (nombre ?? nombreDeInsignia(clave, detalle)) +
    (bloqueada ? `, bloqueada${p01 > 0 ? `, ${Math.round(p01 * 100)} %` : ""}` : "") +
    (!bloqueada && veces && veces > 1 ? `, ${veces} veces` : "");

  const abajo =
    ficha.caja.y + ficha.caja.h + (clave === "racha_26" || clave === "racha_52" ? 14 : clave === "racha_12" || clave === "racha_16" ? 6 : 0);
  const px = Number(tamano);

  return (
    <svg
      ref={ref}
      className={[styles.insignia, desbloqueo ? styles.desbloqueo : "", className ?? ""].filter(Boolean).join(" ")}
      width={px}
      height={px}
      viewBox="0 0 120 120"
      role="img"
      aria-label={etiqueta}
    >
      <defs>
        {degradadosDeMetal(id, metal)}
        {clave === "primera_distancia" && !bloqueada ? caraDeRelieve(`${id}-cara-oro`, "oro") : null}
        {clave === "vuelta" ? (
          <linearGradient id={`${id}-cielo`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: ESMALTES.laton }} />
            <stop offset="0.75" style={{ stopColor: ESMALTES.arena }} />
            <stop offset="1" style={{ stopColor: ESMALTES.papel }} />
          </linearGradient>
        ) : null}
        <linearGradient id={`${id}-arista`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.95} />
          <stop offset="0.42" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-hueco`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity={0.55} />
          <stop offset="0.2" stopColor="#000" stopOpacity={0} />
          <stop offset="0.92" stopColor="#fff" stopOpacity={0} />
          <stop offset="1" stopColor="#fff" stopOpacity={0.18} />
        </linearGradient>
        <radialGradient id={`${id}-lustre`}>
          <stop offset="0" stopColor="#fff" stopOpacity={0.42} />
          <stop offset="0.6" stopColor="#fff" stopOpacity={0.1} />
          <stop offset="1" stopColor="#fff" stopOpacity={0} />
        </radialGradient>
        <clipPath id={`${id}-campo`}>
          <path d={campo} />
        </clipPath>
        <clipPath id={`${id}-fuera`}>
          <path d={fuera} />
        </clipPath>
        {enColor ? (
          <clipPath id={`${id}-esmalte`}>
            <rect x={0} y={r2(nivelDelEsmalte)} width={120} height={120} />
          </clipPath>
        ) : null}
        {L ? (
          <>
            <filter id={`${id}-difusa`} x="-30%" y="-200%" width="160%" height="500%">
              <feGaussianBlur stdDeviation={2.4} />
            </filter>
            <filter id={`${id}-relieve`} x="-20%" y="-20%" width="140%" height="150%">
              <feDropShadow dx={0} dy={2.2} stdDeviation={2.2} floodColor={marca.colores.fondoOscuro} floodOpacity={0.26} />
            </filter>
            <filter id={`${id}-grano`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency={1.6} numOctaves={2} seed={7} />
              <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0" />
            </filter>
          </>
        ) : null}
        {desbloqueo ? (
          <linearGradient id={`${id}-barrido`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: LUZ_DORADA, stopOpacity: 0 }} />
            <stop offset="0.5" style={{ stopColor: LUZ_DORADA, stopOpacity: 0.9 }} />
            <stop offset="1" style={{ stopColor: LUZ_DORADA, stopOpacity: 0 }} />
          </linearGradient>
        ) : null}
      </defs>

      {L ? (
        <ellipse
          className={styles.sombra}
          cx={60}
          cy={r2(Math.min(abajo + 3.4, 115))}
          rx={r2(ficha.caja.w * 0.4)}
          ry={3.2}
          filter={url("difusa")}
          style={{ fill: SOMBRA_DE_CONTACTO }}
        />
      ) : null}

      <g className={styles.cuerpo} filter={L ? url("relieve") : undefined}>
        {escena.debajo?.(enCiego)}
        {/* El canto del pin, el aro y su grano */}
        <path d={fuera} transform={`translate(0 ${L ? 2.4 : 3.6})`} style={{ fill: m.hondo }} />
        <path d={fuera} style={{ fill: url("aro") }} />
        {L ? (
          <rect
            x={0}
            y={0}
            width={120}
            height={120}
            clipPath={url("fuera")}
            filter={url("grano")}
            opacity={m.mate ? 0.55 : 0.3}
            style={{ mixBlendMode: "overlay" }}
          />
        ) : null}
        {escena.aro?.(enCiego)}
        {/* El bisel, en sentido contrario al aro: así se lee en relieve */}
        <path d={silueta(R1)} style={{ fill: url("bisel") }} />
        {m.mate ? null : <path d={silueta(0.5)} fill="none" strokeWidth={L ? 0.9 : 1.6} style={{ stroke: url("arista") }} />}
        {/* El campo de esmalte con su escena */}
        <path d={campo} style={{ fill: enCiego.c(ficha.campo) }} />
        <g clipPath={url("campo")}>
          {escena.arte(enCiego)}
          {enColor ? (
            <>
              <g clipPath={url("esmalte")}>
                <path d={campo} style={{ fill: enColor.c(ficha.campo) }} />
                {escena.arte(enColor)}
              </g>
              <path d={`M0 ${r2(nivelDelEsmalte)}H120`} strokeWidth={L ? 0.9 : 1.6} style={{ stroke: m.luz, opacity: 0.9 }} />
            </>
          ) : null}
          <path d={campo} fill="none" strokeWidth={L ? 3.4 : 4} style={{ stroke: url("hueco") }} />
          {bloqueada ? null : (
            <ellipse
              cx={r2(cajaCampo.x + cajaCampo.w * 0.3)}
              cy={r2(cajaCampo.y + cajaCampo.h * 0.2)}
              rx={r2(cajaCampo.w * 0.3)}
              ry={r2(cajaCampo.h * 0.16)}
              opacity={L ? 0.5 : 0.4}
              style={{ fill: url("lustre") }}
            />
          )}
        </g>
        {escena.encima?.(enCiego)}
        {L && !bloqueada && veces && veces > 1 ? pastillaDeVeces(veces, ficha.caja, enCiego) : null}
        {desbloqueo ? (
          <>
            <g clipPath={url("fuera")}>
              <rect
                className={styles.destello}
                x={-60}
                y={0}
                width={34}
                height={120}
                style={{ fill: url("barrido"), mixBlendMode: "screen" }}
              />
            </g>
            {CHISPAS.map(([fx, fy, r, retardo]) => (
              <path
                key={retardo}
                className={styles.chispa}
                d={destello(
                  ficha.caja.x + (fx === 0 ? 6 : ficha.caja.w * fx),
                  ficha.caja.y + (fy === 0 ? 4 : fy === 1 ? ficha.caja.h - 2 : ficha.caja.h * fy),
                  r,
                )}
                style={{ fill: LUZ_DORADA, ["--retardo" as string]: `${retardo}ms` }}
              />
            ))}
          </>
        ) : null}
      </g>
    </svg>
  );
}

/** Aro, bisel, filete y cara de relieve de un metal, con los ids de este pin. */
function degradadosDeMetal(id: string, metal: Metal): ReactNode {
  const s = METALES[metal].s;
  const offs = [0, 0.2, 0.5, 0.78, 1];
  const paradas = (cs: readonly string[]) => cs.map((c, i) => <stop key={i} offset={offs[i]} style={{ stopColor: c }} />);
  return (
    <>
      {/* Luz arriba a la izquierda */}
      <linearGradient id={`${id}-aro`} gradientUnits="userSpaceOnUse" x1="44" y1="8" x2="76" y2="112">
        {paradas(s)}
      </linearGradient>
      <linearGradient id={`${id}-bisel`} gradientUnits="userSpaceOnUse" x1="44" y1="8" x2="76" y2="112">
        {paradas([...s].reverse())}
      </linearGradient>
      <linearGradient id={`${id}-filete`} gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="110">
        <stop offset="0" style={{ stopColor: s[0] }} />
        <stop offset="0.5" style={{ stopColor: s[1] }} />
        <stop offset="1" style={{ stopColor: s[2] }} />
      </linearGradient>
      {caraDeRelieve(`${id}-cara`, metal)}
    </>
  );
}

/** La cara de lo que va en relieve (cifras, hojas, estrellas, cuerda). */
function caraDeRelieve(id: string, metal: Metal): ReactNode {
  const s = METALES[metal].s;
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style={{ stopColor: s[0] }} />
      <stop offset="0.45" style={{ stopColor: s[1] }} />
      <stop offset="1" style={{ stopColor: s[3] }} />
    </linearGradient>
  );
}

/** «×3» en una pastilla Noche con filete, arriba a la derecha de la pieza. */
function pastillaDeVeces(veces: number, caja: { x: number; y: number; w: number }, p: Pincel): ReactNode {
  const texto = `×${veces}`;
  const w = 6 + texto.length * 5.6;
  const cx = Math.min(caja.x + caja.w - 2, 120 - w / 2 - 1);
  const cy = Math.max(caja.y + 4, 8);
  return (
    <g>
      <rect x={r2(cx - w / 2)} y={r2(cy - 6.5 + 1)} width={r2(w)} height={13} rx={6.5} style={{ fill: p.hondo, opacity: 0.5 }} />
      <rect x={r2(cx - w / 2)} y={r2(cy - 6.5)} width={r2(w)} height={13} rx={6.5} strokeWidth={1.1} style={{ fill: p.c("noche"), stroke: p.filete }} />
      <text x={r2(cx)} y={r2(cy + 3.1)} textAnchor="middle" fontSize={9} fontWeight={800} className={p.letra} style={{ fill: p.c("papel") }}>
        {texto}
      </text>
    </g>
  );
}

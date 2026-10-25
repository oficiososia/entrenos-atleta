import { cn } from "@/lib/utils";
import type { PasoId } from "@/lib/integraciones/pasos";
import {
  capturaReal,
  pantallasDelPaso,
  parsearCapturas,
  type Pantalla,
  type PantallaId,
} from "@/lib/integraciones/tutorial";

import styles from "./tutorial.module.css";

/**
 * La imagen de cada paso del asistente de Integraciones: la pantalla de fuera
 * (intervals.icu o Garmin Connect) dibujada en simple, con lo que hay que
 * tocar en un recuadro naranja y numerado. Qué pantallas, sus textos y la
 * regla de qué etiquetas se escriben literales viven en
 * `lib/integraciones/tutorial.ts`. Lo pinta `asistente.tsx` bajo la frase.
 *
 * SVG en línea y no fichero: cero peticiones, unos pocos cientos de bytes, y
 * los colores salen de los tokens, así que vale en claro y en oscuro.
 * Si hay captura real en `public/tutorial/<pantalla>.png`, va ella.
 */

const CAPTURAS = parsearCapturas(process.env.NEXT_PUBLIC_TUTORIAL_CAPTURAS);

export function TutorialDelPaso({ paso }: { paso: PasoId }) {
  const pantallas = pantallasDelPaso(paso);
  if (pantallas.length === 0) return null;
  return (
    <div className={cn("grid gap-3", pantallas.length > 1 && "sm:grid-cols-2")}>
      {pantallas.map((p) => (
        <figure key={p.id} className="flex flex-col gap-1.5">
          <ImagenDePantalla pantalla={p} />
          <figcaption className="text-sm text-[color:var(--color-fg-muted)]">{p.pie}</figcaption>
        </figure>
      ))}
    </div>
  );
}

function ImagenDePantalla({ pantalla }: { pantalla: Pantalla }) {
  const real = capturaReal(pantalla.id, CAPTURAS);
  if (real) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- captura opcional de tamaño desconocido; next/image pide medidas
      <img
        src={real}
        alt={pantalla.alt}
        loading="lazy"
        decoding="async"
        className="w-full rounded-xl border border-[color:var(--color-border)]"
      />
    );
  }
  const Dibujo = DIBUJOS[pantalla.id];
  return (
    <svg
      viewBox="0 0 320 200"
      role="img"
      aria-label={pantalla.alt}
      className={styles.lienzo}
    >
      <Dibujo n={pantalla.desde} />
    </svg>
  );
}

/* ── Piezas ─────────────────────────────────────────────────────────────── */

function Marco({ sitio, pagina }: { sitio: string; pagina?: string }) {
  return (
    <>
      <rect x={1} y={1} width={318} height={198} rx={12} className={styles.marco} />
      <path d="M1 13a12 12 0 0 1 12-12h294a12 12 0 0 1 12 12v21H1z" className={styles.cabecera} />
      <text x={16} y={22} className={styles.texto}>
        {sitio}
      </text>
      {pagina ? (
        <text x={304} y={22} textAnchor="end" className={styles.textoSuave}>
          {pagina}
        </text>
      ) : null}
    </>
  );
}

function Barra({ x, y, w, h = 7 }: { x: number; y: number; w: number; h?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} className={styles.barra} />;
}

/** El recuadro de lo que hay que tocar, con su número arriba a la izquierda. */
function Resalte({
  x,
  y,
  w,
  h,
  n,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  n: number;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} className={styles.resalte} />
      <circle cx={x} cy={y} r={10} className={styles.insignia} />
      <text x={x} y={y + 4} textAnchor="middle" className={styles.insigniaTexto}>
        {n}
      </text>
    </g>
  );
}

function Interruptor({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={34} height={20} rx={10} className={styles.interruptorOn} />
      <circle cx={x + 24} cy={y + 10} r={7.5} className={styles.pomo} />
    </g>
  );
}

function Casilla({ x, y, marcada }: { x: number; y: number; marcada: boolean }) {
  return marcada ? (
    <g>
      <rect x={x} y={y} width={18} height={18} rx={4} className={styles.boton} />
      <path
        d={`M${x + 4} ${y + 9.5}l3.5 3.5 6.5-7`}
        fill="none"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: "var(--color-brand-fg)" }}
      />
    </g>
  ) : (
    <rect x={x} y={y} width={18} height={18} rx={4} className={styles.campo} />
  );
}

/* ── Las pantallas ──────────────────────────────────────────────────────── */

/** Alta de intervals.icu: el formulario no está comprobado, va en barras. */
function Cuenta({ n }: { n: number }) {
  return (
    <>
      <Marco sitio="intervals.icu" />
      <Barra x={24} y={48} w={110} h={9} />
      <rect x={24} y={70} width={272} height={26} rx={6} className={styles.campo} />
      <Barra x={34} y={80} w={90} />
      <rect x={24} y={104} width={272} height={26} rx={6} className={styles.campo} />
      <Barra x={34} y={114} w={70} />
      <Resalte x={17} y={63} w={286} h={74} n={n} />
      <rect x={24} y={152} width={272} height={30} rx={8} className={styles.boton} />
      <rect x={130} y={164} width={60} height={7} rx={3.5} className={styles.botonBarra} />
      <Resalte x={17} y={145} w={286} h={44} n={n + 1} />
    </>
  );
}

const MARCAS = ["Garmin", "COROS", "Wahoo", "Suunto"] as const;

/** Settings de intervals.icu: un apartado por marca; el botón de conectar no está comprobado. */
function Reloj({ n }: { n: number }) {
  return (
    <>
      <Marco sitio="intervals.icu" pagina="Settings" />
      {MARCAS.map((m, i) => {
        const y = 44 + i * 38;
        const garmin = i === 0;
        return (
          <g key={m} className={garmin ? undefined : styles.apagado}>
            <text x={24} y={y + 20} className={styles.texto}>
              {m}
            </text>
            <rect
              x={222}
              y={y + 6}
              width={74}
              height={22}
              rx={11}
              className={garmin ? styles.boton : styles.campo}
            />
            <rect
              x={239}
              y={y + 13.5}
              width={40}
              height={7}
              rx={3.5}
              className={garmin ? styles.botonBarra : styles.barra}
            />
          </g>
        );
      })}
      <Resalte x={215} y={43} w={88} h={36} n={n} />
    </>
  );
}

/** Garmin Connect pidiendo permiso: los nombres de los permisos van en castellano, nuestros. */
function GarminPermisos({ n }: { n: number }) {
  return (
    <>
      <Marco sitio="Garmin Connect" />
      <Barra x={24} y={44} w={220} />
      <Barra x={24} y={54} w={160} />
      {(["Actividades", "Entrenos"] as const).map((t, i) => {
        const y = 72 + i * 30;
        return (
          <g key={t}>
            <text x={24} y={y + 15} className={styles.texto}>
              {t}
            </text>
            <Interruptor x={262} y={y + 1} />
          </g>
        );
      })}
      <Resalte x={15} y={67} w={290} h={64} n={n} />
      <rect x={24} y={156} width={272} height={28} rx={8} className={styles.boton} />
      <rect x={130} y={166.5} width={60} height={7} rx={3.5} className={styles.botonBarra} />
      <Resalte x={17} y={149} w={286} h={42} n={n + 1} />
    </>
  );
}

/** Settings → Garmin: la casilla «Upload planned workouts» (comprobada, foro hilo 1521). */
function Subir({ n }: { n: number }) {
  return (
    <>
      <Marco sitio="intervals.icu" pagina="Settings" />
      <text x={24} y={58} className={styles.texto}>
        Garmin
      </text>
      <g className={styles.apagado}>
        <Casilla x={24} y={72} marcada={false} />
        <Barra x={52} y={78} w={130} />
      </g>
      <Casilla x={24} y={108} marcada />
      <text x={52} y={121} className={styles.texto}>
        Upload planned workouts
      </text>
      <Resalte x={15} y={100} w={290} h={34} n={n} />
      <g className={styles.apagado}>
        <Casilla x={24} y={148} marcada={false} />
        <Barra x={52} y={154} w={100} />
      </g>
    </>
  );
}

/** Athletes con su botón «Add Coach» (comprobado, foro hilo 1092). */
function Entrenador({ n }: { n: number }) {
  return (
    <>
      <Marco sitio="intervals.icu" pagina="Athletes" />
      <Barra x={24} y={56} w={90} h={9} />
      <rect x={204} y={46} width={92} height={28} rx={8} className={styles.boton} />
      <text x={250} y={64} textAnchor="middle" className={styles.botonTexto}>
        Add Coach
      </text>
      <Resalte x={197} y={39} w={106} h={42} n={n} />
      <g className={styles.apagado}>
        {[96, 128, 160].map((y) => (
          <g key={y}>
            <circle cx={36} cy={y + 10} r={10} className={styles.barra} />
            <Barra x={56} y={y + 6} w={120} />
          </g>
        ))}
      </g>
    </>
  );
}

const DIBUJOS: Record<PantallaId, (p: { n: number }) => React.ReactElement> = {
  "icu-cuenta": Cuenta,
  "icu-reloj": Reloj,
  "garmin-permisos": GarminPermisos,
  "icu-subir": Subir,
  "icu-entrenador": Entrenador,
};

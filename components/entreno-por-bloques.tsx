/**
 * entreno-por-bloques.tsx — TU ENTRENO POR BLOQUES: una fila por serie, en vez
 * de la tira de texto de TrainingPeaks. La misma jerarquía en los cuatro
 * deportes, y la misma que pinta la app del entrenador
 * (`entrenos-online/components/workouts/entreno-por-bloques.tsx`; petición del
 * dueño, 26-oct-2026: «más sencillo, sin tanta etiqueta, la descripción de un
 * bloque dentro de la misma línea»):
 *
 *   8 × 75 /10″   25 estilos patada – 50 ● Z1                 600 m
 *   └ la dosis,   └ el reparto o la descripción, en texto     └ el total
 *     mono y        normal: la zona es un punto de su color
 *     negrita       con su código; el material y la técnica,
 *                   palabras sueltas (sin cajitas)
 *
 * Los grupos («2x …») van sangrados y las secciones («-----») con un
 * separador fino. Cada serie lleva a su izquierda una RAYA del color de su
 * zona (Amanecer, 2-nov-2026: «La sesión, paso a paso»): la más alta de la
 * fila, que es la que dice lo que cuesta; sin zona, una raya neutra.
 *
 * La maqueta llega hecha del servidor (`AthleteAssignment.bloques`, que sale de
 * `lib/workouts/entreno-por-bloques.ts`, espejo idéntico del de entrenos-online):
 * aquí solo se pinta, y por eso el lector no viaja al navegador. Lo que el
 * lector no leyó sale tal cual, en su sitio. Encima de los bloques, en una
 * línea discreta, el material de TODO el entreno con sus metros
 * (`lib/workouts/material-de-sesion.ts`, también espejo).
 *
 * Lo usan «Hoy» (`components/hoy/hoy-screen.tsx`) y la ficha de la sesión (`components/detalle-sesion/disciplinas.tsx`).
 */

import { Fragment, type ReactNode } from "react";

import { zoneColor } from "@/lib/design/tokens";
import type {
  EntrenoPorBloques,
  Fila,
  FilaSerie,
  PiezaDeSerie,
} from "@/lib/workouts/entreno-por-bloques";

import styles from "./entreno-por-bloques.module.css";

/** Zona («Z2») → su rango en el ritmo o los vatios del atleta («4:30–4:50 /km»). */
export type RangosDeZona = Readonly<Record<string, string>>;

export function EntrenoPorBloquesVista({
  entreno,
  className,
  rangos,
}: {
  entreno: EntrenoPorBloques;
  className?: string;
  /** Con umbrales, cada zona dice a qué ritmo o potencia es para ESTE atleta (QA 8-nov, N-06). */
  rangos?: RangosDeZona;
}) {
  const soloDigitos = (t: string | null | undefined) => (t ?? "").replace(/\D/g, "");
  // Una sola sección: su total, el del pie y el de la tarjeta de arriba eran el mismo «2100 m».
  const unaSeccion = entreno.secciones.length === 1;
  return (
    <div
      data-testid="entreno-por-bloques"
      className={[styles.entreno, className].filter(Boolean).join(" ")}
    >
      {/* `?.`: una maqueta guardada antes de que existiera el campo no lo trae. */}
      {entreno.material?.length ? (
        <LineaDeMaterial material={entreno.material} total={soloDigitos(entreno.total)} />
      ) : null}
      {entreno.secciones.map((s, i) => (
        <section key={i} className={styles.seccion}>
          {s.titulo || s.total ? (
            <div className={styles.cabecera}>
              <span>{s.titulo}</span>
              {s.total && !unaSeccion ? <span className={styles.num}>{s.total}</span> : null}
            </div>
          ) : null}
          <Filas filas={s.filas} rangos={rangos} />
        </section>
      ))}
      {entreno.total && !unaSeccion ? (
        <div className={styles.total}>
          <span className={styles.num}>{entreno.total}</span>
        </div>
      ) : null}
    </div>
  );
}

/** 90 → «1′30″»: aquí, para que el lector no viaje al navegador por una cifra. */
function minutos(s: number): string {
  const m = Math.floor(s / 60);
  const seg = Math.round(s % 60);
  return m > 0 ? `${m}′${seg > 0 ? `${String(seg).padStart(2, "0")}″` : ""}` : `${seg}″`;
}

/** «Aletas 600 m · Palas 800 m»: el material que te hace falta para TODO el entreno. */
function LineaDeMaterial({ material, total }: { material: EntrenoPorBloques["material"]; total: string }) {
  return (
    <ul data-testid="material-de-sesion" aria-label="Material" className={styles.material}>
      {material.map((x) => (
        <li key={x.material} className={styles.materialItem}>
          <span className={styles.materialNombre}>{x.etiqueta}</span>
          {x.metros != null && String(x.metros) === total ? null : x.metros != null ? (
            <span className={styles.num}>{x.metros} m</span>
          ) : x.segundos != null ? (
            <span className={styles.num}>{minutos(x.segundos)}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Filas({ filas, rangos }: { filas: readonly Fila[]; rangos?: RangosDeZona }) {
  return (
    <ol className={styles.filas}>
      {filas.map((f, i) =>
        f.tipo === "texto" ? (
          <li key={i} className={styles.texto}>
            {f.texto}
          </li>
        ) : f.tipo === "grupo" ? (
          <li key={i} className={styles.grupo}>
            <div className={styles.grupoCabecera}>
              <span className={styles.veces}>{f.veces}×</span>
              {f.total ? <span className={styles.totalFila}>{f.total}</span> : null}
            </div>
            <div className={styles.grupoCuerpo}>
              <Filas filas={f.filas} rangos={rangos} />
            </div>
          </li>
        ) : (
          <FilaDeSerie key={i} f={f} rangos={rangos} />
        ),
      )}
    </ol>
  );
}

/** La zona: un punto de su color y su código, pequeño; con rampa, «Z1→Z3». */
function Zona({ zona, hasta, rangos }: { zona: string | null; hasta: string | null; rangos?: RangosDeZona }) {
  if (!zona && !hasta) return null;
  const punto = zona ?? hasta!;
  return (
    <span className={styles.zona}>
      <span aria-hidden className={styles.punto} style={{ background: zoneColor(punto) }} />
      {zona ?? ""}
      {hasta ? `→${hasta}` : ""}
      {zona && !hasta && rangos?.[zona] ? <span className={styles.rangoDeZona}> {rangos[zona]}</span> : null}
    </span>
  );
}

/** Una pieza en texto corrido: «25 estilos patada», «50 ● Z1», «100 resp C3-C5». */
function Pieza({ p, rangos }: { p: PiezaDeSerie; rangos?: RangosDeZona }) {
  return (
    <span>
      {/* La cifra y su zona no se separan al partir la línea. */}
      <span className={styles.junto}>
        {p.dosis ? <span className={styles.num}>{p.dosis}</span> : null}
        {p.zona || p.zonaHasta ? (
          <>
            {" "}
            <Zona zona={p.zona} hasta={p.zonaHasta} rangos={rangos} />
          </>
        ) : null}
      </span>
      {p.etiquetas.length > 0 ? ` ${p.etiquetas.join(" ")}` : ""}
      {p.nota ? ` ${p.nota}` : ""}
    </span>
  );
}

/** Lo que va detrás de la dosis: zona, material y técnica de toda la fila, su nota y su reparto. */
function Descripcion({ f, rangos }: { f: FilaSerie; rangos?: RangosDeZona }) {
  const partes: ReactNode[] = [];
  if (f.zona || f.zonaHasta) partes.push(<Zona key="z" zona={f.zona} hasta={f.zonaHasta} rangos={rangos} />);
  const palabras = [...f.etiquetas, f.nota].filter((x): x is string => !!x).join(" ");
  if (palabras) partes.push(<span key="e">{palabras}</span>);
  if (f.piezas.length > 0) {
    partes.push(
      <span key="p">
        {f.piezas.map((p, i) => (
          <Fragment key={i}>
            {i > 0 ? <span className={styles.sep}> – </span> : null}
            <Pieza p={p} rangos={rangos} />
          </Fragment>
        ))}
      </span>,
    );
  }
  if (f.alternas) {
    partes.push(
      <span key="a">
        {f.alternas.map((a, i) => (
          <Fragment key={i}>
            {i > 0 ? <span className={styles.sep}> / </span> : null}
            {a.map((p, j) => (
              <Fragment key={j}>
                {j > 0 ? <span className={styles.sep}> – </span> : null}
                <Pieza p={p} rangos={rangos} />
              </Fragment>
            ))}
          </Fragment>
        ))}
      </span>,
    );
  }
  return (
    <>
      {partes.map((x, i) => (
        <Fragment key={i}>
          {i > 0 ? " " : null}
          {x}
        </Fragment>
      ))}
    </>
  );
}

/** La zona más alta que toca la fila (la suya, la de sus piezas o la de sus alternas). */
function zonaDeLaRaya(f: FilaSerie): string | null {
  const piezas = [...f.piezas, ...(f.alternas ?? []).flat()];
  const zonas = [f.zona, f.zonaHasta, ...piezas.flatMap((p) => [p.zona, p.zonaHasta])].filter(
    (z): z is string => z != null && /\d/.test(z),
  );
  if (zonas.length === 0) return null;
  const n = (z: string) => parseInt(z.replace(/\D/g, ""), 10);
  return zonas.reduce((alta, z) => (n(z) > n(alta) ? z : alta));
}

function FilaDeSerie({ f, rangos }: { f: FilaSerie; rangos?: RangosDeZona }) {
  const zona = zonaDeLaRaya(f);
  return (
    <li className={styles.serie}>
      <span aria-hidden className={styles.raya} style={zona ? { background: zoneColor(zona) } : undefined} />
      <span className={styles.dosis}>
        {f.veces != null ? `${f.veces} × ` : ""}
        {f.dosis ?? ""}
        {f.descanso ? <span className={styles.descanso}> /{f.descanso}</span> : null}
        {f.salida ? <span className={styles.descanso}> {f.salida}</span> : null}
      </span>
      <span className={styles.contenido}>
        <Descripcion f={f} rangos={rangos} />
      </span>
      <span className={styles.totalFila}>{f.total}</span>
    </li>
  );
}

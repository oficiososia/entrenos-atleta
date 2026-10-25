/**
 * entreno-por-bloques.tsx — TU ENTRENO POR BLOQUES: una fila por serie (veces ×
 * distancia o tiempo, descanso, zona con su color, material y técnica como
 * etiquetas, las piezas de cada repetición y el total), en vez de la tira de
 * texto de TrainingPeaks.
 *
 * La maqueta llega hecha del servidor (`AthleteAssignment.bloques`, que sale de
 * `lib/workouts/entreno-por-bloques.ts`, espejo idéntico del de entrenos-online,
 * donde la pinta el modal del hueco del grupo): aquí solo se pinta, y por eso
 * el lector no viaja al navegador. Lo que el lector no leyó sale tal cual, en
 * su sitio.
 *
 * Encima de los bloques, el material de TODO el entreno con sus metros
 * (`lib/workouts/material-de-sesion.ts`, también espejo).
 *
 * Lo usan «Hoy» (`components/hoy/hoy-screen.tsx`) y el día (`assignment-card.tsx`).
 */

import { Fragment } from "react";

import { zoneColor, zoneFgColor } from "@/lib/design/tokens";
import type {
  EntrenoPorBloques,
  Fila,
  FilaSerie,
  PiezaDeSerie,
} from "@/lib/workouts/entreno-por-bloques";

import styles from "./entreno-por-bloques.module.css";

export function EntrenoPorBloquesVista({
  entreno,
  className,
}: {
  entreno: EntrenoPorBloques;
  className?: string;
}) {
  return (
    <div
      data-testid="entreno-por-bloques"
      className={[styles.entreno, className].filter(Boolean).join(" ")}
    >
      {/* `?.`: una maqueta guardada antes de que existiera el campo no lo trae. */}
      {entreno.material?.length ? <LineaDeMaterial material={entreno.material} /> : null}
      {entreno.secciones.map((s, i) => (
        <section key={i} className={styles.seccion}>
          {s.titulo || s.total ? (
            <div className={styles.cabecera}>
              <span>{s.titulo}</span>
              {s.total ? <span className={styles.num}>{s.total}</span> : null}
            </div>
          ) : null}
          <Filas filas={s.filas} />
        </section>
      ))}
      {entreno.total ? (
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

/** «Pull 800 m · Palas 800 m · Tubo 800 m»: el material que te hace falta para TODO el entreno. */
function LineaDeMaterial({ material }: { material: EntrenoPorBloques["material"] }) {
  return (
    <ul data-testid="material-de-sesion" aria-label="Material" className={styles.material}>
      {material.map((x) => (
        <li key={x.material} className={styles.materialItem}>
          <span>{x.etiqueta}</span>
          {x.metros != null ? (
            <span className={styles.materialNum}>{x.metros} m</span>
          ) : x.segundos != null ? (
            <span className={styles.materialNum}>{minutos(x.segundos)}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Filas({ filas }: { filas: readonly Fila[] }) {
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
              <Filas filas={f.filas} />
            </div>
          </li>
        ) : (
          <FilaDeSerie key={i} f={f} />
        ),
      )}
    </ol>
  );
}

function ChipZona({ zona }: { zona: string }) {
  return (
    <span
      className={styles.zona}
      style={{ background: zoneColor(zona), color: zoneFgColor(zona) }}
    >
      {zona}
    </span>
  );
}

function Zona({ zona, hasta }: { zona: string | null; hasta: string | null }) {
  if (!zona && !hasta) return null;
  return (
    <span className={styles.zonas}>
      {zona ? <ChipZona zona={zona} /> : null}
      {hasta ? (
        <>
          <span aria-hidden className={styles.sep}>
            →
          </span>
          <ChipZona zona={hasta} />
        </>
      ) : null}
    </span>
  );
}

function Pieza({ p }: { p: PiezaDeSerie }) {
  return (
    <span className={styles.pieza}>
      {p.dosis ? <span className={styles.num}>{p.dosis}</span> : null}
      <Zona zona={p.zona} hasta={p.zonaHasta} />
      {p.etiquetas.map((e) => (
        <span key={e} className={styles.etiqueta}>
          {e}
        </span>
      ))}
      {p.nota ? <span className={styles.nota}>{p.nota}</span> : null}
    </span>
  );
}

function FilaDeSerie({ f }: { f: FilaSerie }) {
  const tabula = f.piezas.length > 1 || (f.alternas?.length ?? 0) > 0;
  return (
    <li
      className={styles.serie}
      style={{ borderLeftColor: f.zona ? zoneColor(f.zona) : "var(--color-border)" }}
    >
      <span className={styles.dosis}>
        {f.veces != null ? `${f.veces} × ` : ""}
        {f.dosis ?? ""}
        {f.descanso ? <span className={styles.descanso}> /{f.descanso}</span> : null}
        {f.salida ? <span className={styles.descanso}> {f.salida}</span> : null}
      </span>
      <span className={styles.contenido}>
        <Zona zona={f.zona} hasta={f.zonaHasta} />
        {f.etiquetas.map((e) => (
          <span key={e} className={styles.etiqueta}>
            {e}
          </span>
        ))}
        {f.nota ? <span className={styles.nota}>{f.nota}</span> : null}
        {/* Una sola pieza: en la misma línea. */}
        {!tabula && f.piezas.length === 1 ? <Pieza p={f.piezas[0]} /> : null}
      </span>
      <span className={styles.totalFila}>{f.total}</span>
      {/* Varias piezas por repetición («75 Z1 · 25 DESC») o alternativas: debajo,
          sangradas y una por línea, como se lee en la pizarra de la piscina
          (petición del dueño, 25-oct). */}
      {tabula ? (
        <ul className={styles.piezasTabuladas}>
          {f.piezas.length > 1
            ? f.piezas.map((p, i) => (
                <li key={`p${i}`} className={styles.piezaTabulada}>
                  <Pieza p={p} />
                </li>
              ))
            : null}
          {f.alternas?.map((a, i) => (
            <li key={`a${i}`} className={styles.piezaTabulada}>
              {i > 0 ? <span className={styles.sep}>o</span> : null}
              {a.map((p, j) => (
                <Fragment key={j}>
                  {j > 0 ? <span className={styles.sep}>·</span> : null}
                  <Pieza p={p} />
                </Fragment>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

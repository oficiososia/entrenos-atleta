"use client";

import type { CSSProperties } from "react";

import { BotonDeAplauso } from "@/components/grupo-social/boton-de-aplauso";
import type { FilaFeed } from "@/lib/grupo-social/contrato";
import {
  deporteDe,
  diaYFranja,
  metaDeEntreno,
  tituloDeItemInsignia,
  vistaDeMeta,
  type MetaLeida,
} from "@/lib/grupo-social/pantalla";
import { cn } from "@/lib/utils";

import { AvatarDelGrupo } from "./avatares-del-grupo";
import { CabezaDeSeccion } from "./cabeza-de-seccion";
import styles from "./hoy.module.css";

/**
 * «Tu grupo» en Hoy (Amanecer, «Borja y el grupo en Hoy»): lo último que han
 * hecho los compañeros que comparten (hasta tres líneas, `lineasDelGrupo`),
 * cada una con su aplauso de 44 px, y la meta común de la semana con su barra
 * en `--meta`. Enlaza a `/grupo`, donde está todo.
 *
 * El aplauso es el MISMO botón del feed de `/grupo` (`<BotonDeAplauso>`):
 * optimista, en oro marcado, y si la base dice que no, vuelve atrás con un
 * aviso. Sin «Deshacer»: aquí basta con volver a tocar.
 *
 * Solo se pinta si ve al grupo (comparte y es mayor de edad); quien lo decide
 * es `leerElGrupoEnHoy`. Un fallo se dice en su línea, sin hacerse pasar por
 * «no hay nada».
 */
export function GrupoEnHoy({
  lineas,
  feedFallo,
  meta,
  metaFallo,
  hoy,
}: {
  lineas: FilaFeed[];
  feedFallo: boolean;
  meta: MetaLeida | null;
  metaFallo: boolean;
  hoy: string;
}) {
  if (lineas.length === 0 && !feedFallo && !meta && !metaFallo) return null;
  return (
    <section className={cn("vidrio", styles.tarjeta, styles.grupo)} aria-labelledby="hoy-grupo">
      <CabezaDeSeccion id="hoy-grupo" titulo="Tu grupo" enlace={{ href: "/grupo", texto: "Ver grupo" }} />

      {feedFallo ? (
        <p role="alert" className={styles.grupoFallo}>
          No se ha podido leer lo último del grupo.
        </p>
      ) : lineas.length > 0 ? (
        <ul className={styles.grupoLineas}>
          {lineas.map((f) => (
            <LineaDelGrupo key={`${f.item_tipo}:${f.item_id}`} f={f} hoy={hoy} />
          ))}
        </ul>
      ) : null}

      {metaFallo ? (
        <p role="alert" className={styles.grupoFallo}>
          No se ha podido leer la meta del grupo.
        </p>
      ) : meta ? (
        <MetaDelGrupo meta={meta} />
      ) : null}
    </section>
  );
}

function LineaDelGrupo({ f, hoy }: { f: FilaFeed; hoy: string }) {
  const deporte = deporteDe(f.deporte);
  const que = f.item_tipo === "insignia" ? `ganó «${tituloDeItemInsignia(f)}»` : (f.titulo ?? deporte?.etiqueta ?? "entrenó");
  const detalle = [diaYFranja(f.dia, f.franja, hoy), f.item_tipo === "insignia" ? "" : metaDeEntreno(f)]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className={styles.grupoLinea}>
      <AvatarDelGrupo nombre={f.nombre} deporte={f.deporte} />
      <p className={styles.grupoTexto}>
        <b>{f.nombre}</b> {que}
        {detalle ? <small>{detalle}</small> : null}
      </p>
      <BotonDeAplauso item={f} />
    </li>
  );
}

/** La meta común: el texto de `vistaDeMeta` y, con cifras, la barra que crece. */
function MetaDelGrupo({ meta }: { meta: MetaLeida }) {
  const v = vistaDeMeta(meta);
  return (
    <div className={styles.grupoMeta}>
      <p className={styles.grupoMetaTexto}>{v.texto}</p>
      {v.tipo === "barra" ? (
        <div
          className={styles.grupoBarra}
          role="meter"
          aria-label="Lo hecho por el grupo esta semana"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.min(100, v.pct)}
          aria-valuetext={v.texto}
          style={{ "--pct": `${Math.min(100, v.pct)}%`, "--marca": `${Math.min(100, v.meta)}%` } as CSSProperties}
        >
          <span className={styles.grupoBarraRelleno} />
          <span className={styles.grupoBarraMarca} aria-hidden />
        </div>
      ) : null}
    </div>
  );
}

import Link from "next/link";
import { Children, type CSSProperties } from "react";
import { ChevronRight, Flag, Plus } from "lucide-react";

import { DibujoDeInsignia } from "@/components/insignias/dibujo-de-insignia";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { eventCountdownLabel } from "@/lib/athlete/agenda";
import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import type { ElGrupoEnHoy } from "@/lib/grupo-social/en-hoy-queries";
import { deporteDe } from "@/lib/grupo-social/pantalla";
import type { FilaFeed } from "@/lib/grupo-social/contrato";

import { cn } from "@/lib/utils";

import { CabezaDeSeccion } from "./esqueletos";
import s from "./pantalla.module.css";

/**
 * «LO ÚLTIMO» (dirección A, 23-dic-2026): lo que ha pasado alrededor de tu
 * sesión, en una lista agrupada de iOS. Una fila por cosa, y solo si la hay:
 *
 *  · la insignia nueva, pequeña (la vitrina está en /grupo);
 *  · tu grupo: quién ha entrenado hoy, con sus caras;
 *  · lo último que te ha escrito tu entrenador;
 *  · tu próxima carrera, con la cuenta atrás (o «Añadir carrera»).
 *
 * Sin nada que contar, la sección no sale. Un fallo de lectura se dice en su
 * fila, nunca se hace pasar por «no hay nada».
 */
export async function LoUltimo({
  grupo,
  nota,
  carrera,
  hoy,
}: {
  grupo: Promise<ElGrupoEnHoy>;
  nota: Promise<NotaDelEntrenador | null>;
  /** La próxima carrera, o `null` sin ninguna; `undefined` si no se pudo leer el plan. */
  carrera: Promise<{ name: string; event_date: string } | null | undefined>;
  hoy: string;
}) {
  const [g, n, c] = await Promise.all([grupo, nota.catch(() => null), carrera.catch(() => undefined)]);

  const filas: React.ReactNode[] = [];

  if (g.estado === "ok" && g.insignia) {
    filas.push(
      <Link
        key="insignia"
        href="/grupo#grupo-insignias"
        className={s.fila}
        aria-label={`Nueva insignia: ${g.insignia.titulo}. Ver tus insignias`}
      >
        <span className={s.insigniaFila} aria-hidden>
          {/* El dibujo, en el servidor: el catálogo de insignias no se descarga para esto. */}
          <DibujoDeInsignia
            id={idDeDibujo()}
            clave={g.insignia.clave}
            detalle={g.insignia.detalle}
            tamano="36"
            nombre={g.insignia.titulo}
          />
        </span>
        <span className={s.filaTexto}>
          <b>{g.insignia.titulo}</b>
          <small>Nueva insignia</small>
        </span>
        <ChevronRight className={s.chevron} aria-hidden />
      </Link>,
    );
  } else if (g.estado === "ok" && g.insigniaFallo) {
    filas.push(
      <p key="insignia" role="status" className={s.fallo}>
        No se han podido leer tus insignias.
      </p>,
    );
  }

  if (g.estado === "fallo" || (g.estado === "ok" && g.grupo?.feedFallo)) {
    filas.push(
      <p key="grupo" role="status" className={s.fallo}>
        No se ha podido leer tu grupo.
      </p>,
    );
  } else if (g.estado === "ok" && g.grupo) {
    const fila = filaDelGrupo(g.grupo.lineas, hoy);
    if (fila) filas.push(fila);
  }

  if (n) {
    filas.push(
      <Link
        key="nota"
        href="/coach"
        className={s.fila}
        aria-label={`Mensaje de ${n.nombre || "tu entrenador"}, ${n.cuando}: ${n.texto}`}
      >
        <span className={cn(s.carita, s.caritaGrande)} aria-hidden>
          {n.iniciales || <Icon name="coach" size={15} />}
        </span>
        <span className={s.filaTexto}>
          <b className={s.unaLinea}>{n.texto}</b>
          <small>
            {n.nombre || "Tu entrenador"} · {n.cuando}
          </small>
        </span>
        <ChevronRight className={s.chevron} aria-hidden />
      </Link>,
    );
  }

  if (c) {
    filas.push(
      <Link key="carrera" href="/objetivos" transitionTypes={IR_AL_DETALLE} className={s.fila}>
        <span className={s.icono} style={{ "--c": "var(--color-laton)" } as CSSProperties} aria-hidden>
          <Flag />
        </span>
        <span className={s.filaTexto}>
          <b className={s.unaLinea}>{c.name}</b>
          <small>Tu próxima carrera</small>
        </span>
        <span className={s.filaFin}>{eventCountdownLabel(c.event_date, hoy)}</span>
        <ChevronRight className={s.chevron} aria-hidden />
      </Link>,
    );
  } else if (c === null) {
    filas.push(
      <Link key="carrera" href="/objetivos?nuevo=1" transitionTypes={IR_AL_DETALLE} className={s.fila}>
        <span className={s.icono} aria-hidden>
          <Plus />
        </span>
        <span className={s.filaTexto}>
          <b>Añadir carrera</b>
          <small>Tu plan se ordena hacia ella</small>
        </span>
        <ChevronRight className={s.chevron} aria-hidden />
      </Link>,
    );
  }

  if (filas.length === 0) return null;
  return (
    <section aria-labelledby="hoy-lo-ultimo" className={s.seccion}>
      <CabezaDeSeccion titulo="Lo último" id="hoy-lo-ultimo" />
      <ul role="list" className={s.filas}>
        {Children.map(filas, (fila) => (
          <li>{fila}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * El `id` de los degradados de la medalla, distinto en cada petición. El de
 * `useId` en el servidor se repite de una petición a otra, y Next guarda ocultas
 * las últimas pantallas (`<Activity>`, `display: none`): con dos «Hoy» en el
 * documento, la medalla visible tomaría los degradados de la oculta, que no se
 * pintan. Se llama después de leer el grupo, ya en tiempo de petición, que es
 * lo que pide `cacheComponents` para un valor al azar.
 */
const idDeDibujo = () => `ins-${crypto.randomUUID()}`;

/**
 * «Ana y 3 más · han entrenado hoy». Las caras de los primeros tres, con el
 * aro de su deporte. Sin nadie hoy, lo último que pasó en el grupo.
 */
function filaDelGrupo(lineas: readonly FilaFeed[], hoy: string) {
  const deOtros = lineas.filter((f) => !f.es_mio && f.item_tipo !== "insignia");
  const deHoy = deOtros.filter((f) => f.dia === hoy);
  const gente = unicos(deHoy.length > 0 ? deHoy : deOtros.slice(0, 1));
  if (gente.length === 0) return null;

  const [primero, ...resto] = gente;
  const quien = resto.length === 0 ? primero.nombre : `${primero.nombre} y ${resto.length} más`;
  const que =
    deHoy.length === 0
      ? `Lo último del grupo: ${primero.titulo ?? deporteDe(primero.deporte)?.etiqueta ?? "un entreno"}`
      : gente.length === 1
        ? "Ha entrenado hoy"
        : "Han entrenado hoy";

  return (
    <Link key="grupo" href="/grupo" className={s.fila}>
      <span className={s.caritas} aria-hidden>
        {gente.slice(0, 3).map((f) => (
          <span
            key={f.athlete_id}
            className={s.carita}
            style={deporteDe(f.deporte) ? ({ boxShadow: `0 0 0 2px var(--color-surface), 0 0 0 3.5px ${deporteDe(f.deporte)!.color}` } as CSSProperties) : undefined}
          >
            {iniciales(f.nombre)}
          </span>
        ))}
      </span>
      <span className={s.filaTexto}>
        <b className={s.unaLinea}>{quien}</b>
        <small className={s.unaLinea}>{que}</small>
      </span>
      <ChevronRight className={s.chevron} aria-hidden />
    </Link>
  );
}

function unicos(filas: readonly FilaFeed[]): FilaFeed[] {
  const vistos = new Set<string>();
  return filas.filter((f) => (vistos.has(f.athlete_id) ? false : (vistos.add(f.athlete_id), true)));
}

function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

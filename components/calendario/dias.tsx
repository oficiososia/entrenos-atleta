import Link from "next/link";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import type { CSSProperties, ReactNode } from "react";

import type {
  CalendarActivity,
  CalendarAssignment,
  CalendarComplianceKind,
  CalendarDay,
} from "@/lib/athlete/calendar";
import type { DisciplineCode } from "@/lib/workouts/stringify";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import { Badge } from "@/components/ui/badge";
import { CheckDibujado } from "@/components/ui/check-dibujado";
import { TiempoEnLaFila } from "@/components/meteo/tiempo-en-la-fila";
import { etiquetaDelResumen, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";

import {
  PrevisualizacionDeSesion,
  PrevisualizacionDeTransicion,
} from "@/components/previsualizacion/previsualizacion";

import { COMPLIANCE_SWATCH, type ComplianceSwatch } from "./compliance";
import { MONTH_NAMES } from "./labels";
import { comparar, volumen, type Comparada } from "./medidas";

export { comparar };
import styles from "./semanas.module.css";

/**
 * dias.tsx — el renglón de UN día del calendario y las fichas de lo que hay en
 * él, en la vista Semana (`vista-semana.tsx`, la lista de siete días del
 * handoff de Nexo). La vista Mes (`mes.tsx`) pinta su propia casilla, más
 * pequeña, pero comparte de aquí las fechas y el nombre accesible del día
 * (`etiquetaDelDia`).
 *
 * Cada día es UN enlace a `/calendario/dia/AAAA-MM-DD`, donde vive el detalle
 * y las acciones; las fichas de dentro no son enlaces (nada de enlaces
 * anidados), y el nombre accesible del día cuenta lo que hay en él.
 *
 * La ficha (Amanecer, «Calendario»): la raya del color de la disciplina a la
 * izquierda, el título 16/800 y la meta en 14; el estado a la derecha. El
 * título lleva su tipo en la misma línea («Carrera · Series», `tituloConTipo`).
 */

export const DISCIPLINE_LABEL = {
  natacion: "Natación",
  ciclismo: "Ciclismo",
  carrera: "Carrera",
} as const;

export function diaDelMes(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** «28 sep»: día y mes abreviado. */
export function fechaCorta(iso: string): string {
  return `${diaDelMes(iso)} ${MONTH_NAMES[Number(iso.slice(5, 7)) - 1].slice(0, 3)}`;
}

/** «5–11 oct» si la semana no cambia de mes; «28 sep – 4 oct» si cambia. */
export function rangoCorto(lunes: string, domingo: string): string {
  if (lunes.slice(0, 7) === domingo.slice(0, 7)) return `${diaDelMes(lunes)}–${fechaCorta(domingo)}`;
  return `${fechaCorta(lunes)} – ${fechaCorta(domingo)}`;
}

function Comparacion({ medidas }: { medidas: Comparada[] }) {
  return (
    <>
      {medidas.map((m, i) => (
        <span key={i} className={styles.medida}>
          {m.hecho ? <span className={styles.hecho}>{m.hecho}</span> : null}
          {m.hecho && m.plan ? <span className={styles.barra}> / </span> : null}
          {m.plan ? <span className={styles.plan}>{m.plan}</span> : null}
        </span>
      ))}
    </>
  );
}

/**
 * El estado de una ficha (Amanecer). «Cumplido» —lo normal, lo que más se
 * repite— es un DISCO verde con el check, que se dibuja al aparecer, y su
 * porcentaje al lado (igual «Hecho», sin porcentaje); «Pendiente», el disco vacío y rayado (el de hoy, con el
 * borde en latón). Los demás estados, que piden atención, llevan su chip con
 * texto (handoff, «Chips → Estado»: píldora tintada, punto de 6 px). El nombre
 * del estado lo dice siempre el lector de pantalla.
 *
 * Lo pintan las fichas de la semana y «La semana pasada» (`semana-pasada.tsx`).
 */
export function EstadoDeCumplido({
  swatch,
  tipo,
  pct,
  suelto = false,
  hoy = false,
}: {
  swatch: ComplianceSwatch;
  tipo: CalendarComplianceKind;
  /** El porcentaje junto al estado; sin él, solo el estado. */
  pct?: number | null;
  suelto?: boolean;
  hoy?: boolean;
}) {
  const porcentaje = pct != null ? `${Math.round(pct)} %` : null;
  // «Hecho» (del plan, sin cifras con las que medirlo) es el mismo disco, sin porcentaje.
  if (tipo === "ok" || tipo === "hecho") {
    return (
      <span className={styles.estadoDisco}>
        <span className="sr-only">{swatch.label}{porcentaje ? ": " : ""}</span>
        {porcentaje ? <span className={styles.estadoPct}>{porcentaje}</span> : null}
        <span className={styles.disco} data-tipo="hecho" aria-hidden>
          <CheckDibujado size={16} />
        </span>
      </span>
    );
  }
  if (tipo === "pending") {
    return (
      <span className={styles.estadoDisco}>
        <span className="sr-only">{swatch.label}</span>
        <span className={styles.disco} data-tipo="pendiente" data-hoy={hoy || undefined} aria-hidden />
      </span>
    );
  }
  return (
    // Sin el punto de `Badge`: este lleva el suyo, rayado si no estaba prescrito.
    <Badge
      tone={swatch.tone}
      punto={false}
      className={styles.estado}
      style={{ "--estado": swatch.color } as CSSProperties}
    >
      <span className={`${styles.estadoPunto}${suelto ? ` ${styles.estadoPuntoSuelto}` : ""}`} aria-hidden />
      {swatch.label}
      {porcentaje ? ` · ${porcentaje}` : ""}
    </Badge>
  );
}

function Ficha({
  disciplina,
  titulo,
  meta,
  estado,
  suelta = false,
}: {
  disciplina: DisciplineCode | null;
  titulo: string;
  meta: ReactNode;
  estado: ReactNode;
  suelta?: boolean;
}) {
  return (
    <span
      className={`${styles.ficha}${suelta ? ` ${styles.fichaSuelta}` : ""}`}
      data-disciplina={disciplina ?? undefined}
    >
      <span className={styles.fichaRaya} aria-hidden />
      <span className={styles.fichaNombre}>{titulo}</span>
      {meta ? <span className={styles.fichaMeta}>{meta}</span> : null}
      {estado}
    </span>
  );
}

function FichaDeEntreno({ a, hoy }: { a: CalendarAssignment; hoy: boolean }) {
  const m = a.primary_match;
  const medidas = comparar(
    { segundos: a.planned?.duration_s, metros: a.planned?.distance_m, disciplina: a.discipline_code },
    m
      ? {
          segundos: m.moving_time_s,
          metros: m.distance_m,
          disciplina: m.discipline_code ?? a.discipline_code,
        }
      : null,
  );
  // Elemento compartido (estilo iPhone, 20-dic-2026): la ficha del día viaja
  // hasta su tarjeta en el detalle del día (`assignment-card.tsx`, mismo nombre).
  return (
    <Compartido nombre={nombreCompartido.sesion(a.id)}>
    <Ficha
      disciplina={a.discipline_code}
      titulo={tituloConTipo(a.title, a.tipo)}
      meta={medidas.length > 0 ? <Comparacion medidas={medidas} /> : null}
      estado={
        <EstadoDeCumplido
          swatch={COMPLIANCE_SWATCH[a.compliance]}
          tipo={a.compliance}
          pct={a.compliance_pct}
          hoy={hoy}
        />
      }
    />
    </Compartido>
  );
}

/**
 * La previsualización compacta de la sesión (`components/previsualizacion/`),
 * bajo su ficha: una línea de resumen y el perfil de zonas. Sin enlace a la
 * fuerza guiada, porque la fila entera ya es un enlace al día.
 */
function FichaConPrevisualizacion({ a, hoy }: { a: CalendarAssignment; hoy: boolean }) {
  return (
    <span className={styles.fichaConPrevisualizacion}>
      <FichaDeEntreno a={a} hoy={hoy} />
      <PrevisualizacionDeSesion sesion={a} compacta enlaceFuerza={false} />
    </span>
  );
}

function FichaSuelta({ act }: { act: CalendarActivity }) {
  const v = volumen(act.moving_time_s, act.distance_m, act.discipline_code);
  const nombre =
    act.name ?? (act.discipline_code ? DISCIPLINE_LABEL[act.discipline_code] : "Actividad");
  // «Sin plan», texto discreto al final de la meta (21-dic-2026): el chip azul
  // en cada actividad suelta no añadía nada a la raya hueca y competía con los
  // estados que sí piden atención. El lector de pantalla lo oye en la etiqueta
  // del día («1 actividad sin plan»).
  return (
    <Ficha
      suelta
      disciplina={act.discipline_code}
      titulo={nombre}
      meta={
        <>
          {v ? (
            <span className={styles.medida}>
              <span className={styles.hecho}>{v}</span>
            </span>
          ) : null}
          <span className={`${styles.medida} ${styles.sinPlan}`}>Sin plan</span>
        </>
      }
      estado={null}
    />
  );
}

/** Nombre accesible del día: la fecha y lo que hay, que es lo que se ve. */
export function etiquetaDelDia(date: string, weekday: string, day: CalendarDay | undefined): string {
  const head = `${weekday} ${diaDelMes(date)} de ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`;
  const entrenos = day?.assignments ?? [];
  const sueltas = day?.loose_activities ?? [];
  if (entrenos.length === 0 && sueltas.length === 0) return `${head} · sin sesiones`;
  const partes = entrenos.map((a) => `${tituloConTipo(a.title, a.tipo)} (${COMPLIANCE_SWATCH[a.compliance].label})`);
  if (sueltas.length > 0) {
    partes.push(sueltas.length === 1 ? "1 actividad sin plan" : `${sueltas.length} actividades sin plan`);
  }
  return `${head} · ${partes.join(", ")}`;
}

export function Dia({
  date,
  weekday,
  day,
  isToday,
  tiempo = null,
}: {
  date: string;
  weekday: string;
  day: CalendarDay | undefined;
  isToday: boolean;
  /** El tiempo del día si cae en la previsión (`components/meteo/tiempo-de-la-semana.tsx`). */
  tiempo?: ResumenDelDia | null;
}) {
  const entrenos = day?.assignments ?? [];
  const sueltas = day?.loose_activities ?? [];
  const vacio = entrenos.length === 0 && sueltas.length === 0;
  const clase = [
    "pulsable pulsable-fila",
    styles.dia,
    isToday ? styles.diaHoy : "",
    vacio ? styles.diaVacio : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={styles.diaItem}>
      <Link
        href={`/calendario/dia/${date}`}
        transitionTypes={IR_AL_DETALLE}
        className={clase}
        aria-label={
          tiempo ? `${etiquetaDelDia(date, weekday, day)} · ${etiquetaDelResumen(tiempo, "tiempo")}` : etiquetaDelDia(date, weekday, day)
        }
        aria-current={isToday ? "date" : undefined}
      >
        <span className={styles.diaCabecera} aria-hidden>
          <span className={styles.diaSemana}>{weekday}</span>
          <span className={styles.diaNumero}>{diaDelMes(date)}</span>
        </span>
        <span className={styles.fichas} aria-hidden>
          {tiempo ? <TiempoEnLaFila r={tiempo} /> : null}
          {entrenos.map((a) => (
            <FichaConPrevisualizacion key={a.id} a={a} hoy={isToday} />
          ))}
          {/* Bici seguida de carrera el mismo día: sus tramos, como encadenado. */}
          <PrevisualizacionDeTransicion
            sesiones={entrenos.map((a) => ({ ...a, scheduled_time: a.scheduled_time ?? null }))}
          />
          {sueltas.map((act) => (
            <FichaSuelta key={`s${act.id}`} act={act} />
          ))}
        </span>
      </Link>
    </li>
  );
}

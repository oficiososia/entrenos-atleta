import Link from "next/link";
import { EnlaceQueViaja } from "@/components/layout/titulo-que-viaja";
import { Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import type { CSSProperties, ReactNode } from "react";

import type {
  CalendarActivity,
  CalendarAssignment,
  CalendarComplianceKind,
  CalendarDay,
} from "@/lib/athlete/calendar";
import { hrefDeLaFicha } from "@/lib/detalle-sesion/enlace";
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
 * él, en la semana de la agenda (`semana-de-la-agenda.tsx`); de aquí salen
 * también las fechas y el nombre accesible del día (`etiquetaDelDia`).
 *
 * Un día con una sesión (o ninguna) es UN enlace a su ficha,
 * `/calendario/dia/AAAA-MM-DD?sesion=…&desde=semana`, y su nombre accesible cuenta lo que
 * hay en él. Con DOS O MÁS (27-dic-2026) cada sesión es su propio enlace: antes
 * todas llevaban a la primera, y solo esa viajaba a su ficha. El resto del
 * renglón (la fecha, el tiempo, lo hecho sin plan) sigue llevando al día, con
 * el enlace de la fecha extendido por debajo. Nada de enlaces anidados.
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
  // hasta la cabecera de su ficha (`components/detalle-sesion/ficha-de-sesion.tsx`, mismo nombre).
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

/** El nombre accesible del enlace del día cuando sus sesiones tienen el suyo: la fecha y cuántas hay. */
export function etiquetaDelDiaConVarias(date: string, weekday: string, day: CalendarDay): string {
  const sueltas = day.loose_activities.length;
  return [
    `${weekday} ${diaDelMes(date)} de ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]}`,
    `${day.assignments.length} sesiones`,
    sueltas === 0 ? null : sueltas === 1 ? "1 actividad sin plan" : `${sueltas} actividades sin plan`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Una sesión de un día con varias: su enlace, con su `?sesion=` y su nombre compartido. */
function EnlaceDeSesion({ a, date, hoy }: { a: CalendarAssignment; date: string; hoy: boolean }) {
  return (
    <EnlaceQueViaja
      viaja={{ nombre: nombreCompartido.sesion(a.id), texto: a.title }}
      href={hrefDeLaFicha(date, { sesion: a.id, desde: "semana" })}
      transitionTypes={IR_AL_DETALLE}
      className={`pulsable ${styles.enlaceDeSesion}`}
      aria-label={`${tituloConTipo(a.title, a.tipo)} (${COMPLIANCE_SWATCH[a.compliance].label})`}
    >
      <FichaConPrevisualizacion a={a} hoy={hoy} />
    </EnlaceQueViaja>
  );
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
  const varias = entrenos.length > 1;
  const clase = [
    varias ? "" : "pulsable pulsable-fila",
    styles.dia,
    isToday ? styles.diaHoy : "",
    vacio ? styles.diaVacio : "",
  ]
    .filter(Boolean)
    .join(" ");
  const etiqueta = varias ? etiquetaDelDiaConVarias(date, weekday, day!) : etiquetaDelDia(date, weekday, day);
  const unica = varias ? undefined : entrenos[0];
  const delDia = {
    transitionTypes: IR_AL_DETALLE,
    "aria-label": tiempo ? `${etiqueta} · ${etiquetaDelResumen(tiempo, "tiempo")}` : etiqueta,
    "aria-current": isToday ? ("date" as const) : undefined,
  };
  const cabecera = (
    <span className={styles.diaCabecera} aria-hidden>
      <span className={styles.diaSemana}>{weekday}</span>
      <span className={styles.diaNumero}>{diaDelMes(date)}</span>
    </span>
  );
  const antes = tiempo ? <TiempoEnLaFila r={tiempo} /> : null;
  const despues = sueltas.map((act) => <FichaSuelta key={`s${act.id}`} act={act} />);

  if (varias) {
    return (
      <li className={styles.diaItem}>
        <div className={clase}>
          <Link href={hrefDeLaFicha(date, { desde: "semana" })} className={styles.enlaceDelDia} {...delDia}>
            {cabecera}
          </Link>
          <div className={styles.fichas}>
            {antes ? <span aria-hidden>{antes}</span> : null}
            {entrenos.map((a) => (
              <EnlaceDeSesion key={a.id} a={a} date={date} hoy={isToday} />
            ))}
            {/* Bici seguida de carrera el mismo día: sus tramos, como encadenado. */}
            <PrevisualizacionDeTransicion
              sesiones={entrenos.map((a) => ({ ...a, scheduled_time: a.scheduled_time ?? null }))}
            />
            {despues.length > 0 ? (
              <span className={styles.fichas} aria-hidden>
                {despues}
              </span>
            ) : null}
          </div>
        </div>
      </li>
    );
  }

  const cuerpo = (
    <>
      {cabecera}
      <span className={styles.fichas} aria-hidden>
        {antes}
        {unica ? <FichaConPrevisualizacion a={unica} hoy={isToday} /> : null}
        {despues}
      </span>
    </>
  );
  return (
    <li className={styles.diaItem}>
      {unica ? (
        <EnlaceQueViaja
          viaja={{ nombre: nombreCompartido.sesion(unica.id), texto: unica.title }}
          href={hrefDeLaFicha(date, { sesion: unica.id, desde: "semana" })}
          className={clase}
          {...delDia}
        >
          {cuerpo}
        </EnlaceQueViaja>
      ) : (
        <Link href={hrefDeLaFicha(date, { desde: "semana" })} className={clase} {...delDia}>
          {cuerpo}
        </Link>
      )}
    </li>
  );
}

import Link from "next/link";
import { Compartido, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import {
  ChevronDown,
  ChevronRight,
  RotateCcw,
  SkipForward,
} from "lucide-react";

import {
  type AthleteAssignment,
  type ComplianceKind,
  type ActividadLite,
} from "@/lib/athlete/queries";
import { DISCIPLINE_META, sportToDiscipline } from "@/lib/actividades/discipline";
import {
  formatDistance,
  formatDuration,
  formatHR,
  formatPercent,
} from "@/lib/actividades/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BotonDeEstado,
  ChipDeLaSesion,
  MarcarHechoDeLaTarjeta,
  SesionConEstado,
} from "@/components/agenda/estado-de-la-sesion";
import { Card } from "@/components/ui/card";
import { StrengthList } from "@/components/strength-list";
import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { WorkoutProfile } from "@/components/workout-profile";
import { EntrenoPorBloquesVista } from "@/components/entreno-por-bloques";
import { cn } from "@/lib/utils";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import {
  saveAssignmentFeedback,
  updateAssignmentStatus,
} from "@/app/(app)/actions";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { DeslizarLaSesion } from "@/components/agenda/deslizar-la-sesion";
import { EnviarAlReloj } from "@/components/intervals-icu/enviar-al-reloj";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { CampoDolor } from "@/components/lesiones/campo-dolor";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import styles from "./assignment-card.module.css";

/**
 * assignment-card.tsx — la tarjeta de un entreno en el DÍA del calendario
 * (`app/(app)/calendario/dia/[date]/page.tsx`, su único consumidor).
 *
 * Es la «Tarjeta de sesión» del handoff de Nexo, y cada cosa sale UNA vez
 * (revisión de diseño del 28-oct):
 *   1. icono + disciplina en su color · el chip de estado;
 *   2. el título, 20/700;
 *   3. PENDIENTE, la meta en una línea —«53 min · 3100 m»—; HECHA, plan →
 *      hecho medida a medida: lo hecho en tinta, lo planificado en gris. Es el
 *      núcleo (el cumplimiento) y se queda;
 *   4. la sesión del entrenador, el enlace a la actividad, el feedback y las
 *      acciones, con «Enviar al reloj» si está por venir (`EnviarAlReloj`).
 *
 * «Marcar hecho» es optimista y con «Deshacer», y su chip cambia a la vez
 * (`components/agenda/estado-de-la-sesion.tsx`, por contexto: esta tarjeta es
 * de servidor). Siendo HOY y pendiente es el principal grande, y si es la
 * única pendiente del día se queda fija abajo en el móvil
 * (`lib/athlete/marcar-hecho.ts`). Pendiente, también se marca deslizándola a la
 * derecha o se salta a la izquierda (`components/agenda/deslizar-la-sesion.tsx`,
 * que pulsa estos mismos botones).
 *
 * La tarjeta lleva un TINTE suave del color de su deporte y el borde a juego
 * (`assignment-card.module.css`, 29-oct): natación azulada, bici naranja,
 * carrera verde. «Marcar hecho» es el principal del handoff (Noche / Papel),
 * no un verde a fuego: el verde es del estado «Cumplido», no de un botón.
 * Fuera quedaron el borde lateral de acento, la barra de progreso y el chip
 * «Hecho» (los tres repetían el chip de cumplimiento), la etiqueta de
 * disciplina repetida, el rótulo «PLANEADO» y la píldora «Hecho · <nombre>».
 */

/**
 * El ÚNICO chip de estado de la tarjeta. El cumplimiento manda (es la
 * comparación plan → hecho) y solo lo sustituyen los estados que el
 * cumplimiento no puede contar: «Omitido» (lo saltó él) y «Hecho» cuando lo
 * marcó sin que haya nada con lo que comparar.
 */
function chipDeEstado(
  status: AthleteAssignment["status"],
  compliance: AthleteAssignment["compliance"],
): {
  label: string;
  tone: "neutral" | "success" | "warning" | "offrange" | "danger" | "info";
  title?: string;
} {
  if (status === "skipped") return { label: "Omitido", tone: "warning" };
  if (status === "completed" && (compliance.kind === "pending" || compliance.kind === "sin-dato")) {
    return { label: "Hecho", tone: "success" };
  }
  const pct = compliance.pct != null ? ` · ${formatPercent(compliance.pct)}` : "";
  return {
    label: `${COMPLIANCE_LABEL[compliance.kind]}${pct}`,
    tone: COMPLIANCE_TONE[compliance.kind],
    title:
      compliance.pct != null
        ? `${formatPercent(compliance.pct)} sobre ${
            compliance.basis === "distance" ? "la distancia" : "el tiempo"
          } planificado`
        : undefined,
  };
}

const COMPLIANCE_LABEL: Record<ComplianceKind, string> = {
  ok: "Cumplido",
  partial: "Parcial",
  off: "Fuera de rango",
  missed: "No realizado",
  "sin-dato": "Sin datos",
  pending: "Pendiente",
  unplanned: "Realizado",
};

const COMPLIANCE_TONE: Record<
  ComplianceKind,
  "success" | "warning" | "offrange" | "danger" | "info" | "neutral"
> = {
  ok: "success",
  partial: "warning",
  off: "offrange",
  missed: "danger",
  "sin-dato": "neutral",
  pending: "neutral",
  unplanned: "info",
};

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

interface MetricRowProps {
  label: string;
  actual: number | null | undefined;
  planned: number | null | undefined;
  format: (n: number | null | undefined) => string;
  /** Marcada sin datos del reloj: lo hecho es lo planificado, en gris y con «≈». */
  segunPlan?: boolean;
}

/**
 * Una fila de la comparación plan → hecho: la medida en gris a la izquierda y,
 * a la derecha, lo hecho en tinta y lo planificado detrás de la barra en gris
 * —«1h 25min / 1h 30min»—, la misma forma que la tarjeta de volumen y las
 * fichas del calendario. Sin caja, sin icono y sin mayúsculas. Una medida sin
 * ninguna de las dos cifras no ocupa fila.
 */
function MetricRow({
  label,
  actual,
  planned,
  format,
  segunPlan = false,
}: MetricRowProps) {
  const hasActual = actual != null;
  const hasPlanned = planned != null && planned > 0;
  if (!hasActual && !hasPlanned) return null;
  const soloPlan = segunPlan && !hasActual;
  return (
    <div
      className="flex items-baseline justify-between gap-3"
      data-segun-plan={soloPlan ? "" : undefined}
    >
      <dt className="text-[color:var(--color-fg-subtle)]">{label}</dt>
      <dd>
        {soloPlan ? (
          <span className="text-[color:var(--color-fg-muted)]" title="Según lo planificado">
            ≈{format(planned)}
          </span>
        ) : hasActual && hasPlanned ? (
          <>
            <span className="font-semibold text-[color:var(--color-fg)]">{format(actual)}</span>
            <span className="text-[color:var(--color-fg-subtle)]"> / {format(planned)}</span>
          </>
        ) : hasActual ? (
          <span className="font-semibold text-[color:var(--color-fg)]">{format(actual)}</span>
        ) : (
          <span className="text-[color:var(--color-fg-subtle)]">{format(planned)}</span>
        )}
      </dd>
    </div>
  );
}

/**
 * El enlace a la actividad con la que casó: terciario, de una línea. Antes era
 * una píldora «Hecho · <nombre>» que repetía el chip de estado y, casi siempre,
 * el título del plan.
 */
function ActualLink({
  match,
  expectedDiscipline,
}: {
  match: ActividadLite;
  expectedDiscipline: AthleteAssignment["discipline_code"];
}) {
  const actualDiscipline = sportToDiscipline(match.sport_type);
  const mismatched =
    expectedDiscipline != null &&
    actualDiscipline != null &&
    actualDiscipline !== expectedDiscipline;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <Link
        href={`/actividades/${match.id}`}
        transitionTypes={IR_AL_DETALLE}
        className="-ml-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] px-1 text-[length:var(--fs-4)] text-[color:var(--color-fg)] underline underline-offset-4 pulsable hover:bg-[color:var(--color-surface-2)]"
      >
        Ver la actividad
        <ChevronRight className="size-4 text-[color:var(--color-fg-subtle)]" aria-hidden />
      </Link>
      {mismatched && <Badge tone="warning">Disciplina distinta</Badge>}
    </div>
  );
}

export function AssignmentCard({
  a,
  dolor,
  lesionesDelDolor,
  conIntervals = false,
  alReloj = false,
  esHoy = false,
  pendientesDelDia = 0,
}: {
  a: AthleteAssignment;
  /** ¿Es una sesión de hoy (`todayIso()`)? Con `pendientesDelDia`, decide cómo se presenta «Marcar hecho». */
  esHoy?: boolean;
  /** Cuántas sesiones del día siguen pendientes, contando esta. */
  pendientesDelDia?: number;
  /** ¿Se ofrece «Enviar al reloj»? Lo decide quien la pinta (lo pasado no se manda). */
  alReloj?: boolean;
  /** ¿Tiene intervals.icu conectado? Decide si «Sin datos del reloj» lleva «Cómo grabarlo». */
  conIntervals?: boolean;
  /** Con lesión abierta, el dolor ya apuntado (o `null`); `undefined` = no se pide. */
  dolor?: number | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
}) {
  const expectedMeta = a.discipline_code
    ? DISCIPLINE_META[a.discipline_code]
    : null;
  const primary = a.actividades_emparejadas[0]?.activity ?? null;
  const estado = chipDeEstado(a.status, a.compliance);

  const discipline = a.discipline_code;
  const sportFg = discipline
    ? SPORT_COLOR[discipline]
    : "text-[color:var(--color-fg-muted)]";
  // Título «Ciclismo» bajo la disciplina «Ciclismo»: el nombre se dice una vez
  // (queda el icono en su color y el título).
  const tituloEsLaDisciplina =
    expectedMeta != null &&
    a.title.trim().toLocaleLowerCase("es") === expectedMeta.label.toLocaleLowerCase("es");
  // Pendiente (nada hecho con lo que comparar): la meta en UNA línea.
  const conHecho = primary != null || a.sin_datos_del_reloj;
  const meta = [
    a.planned?.duration_s ? formatDuration(a.planned.duration_s) : null,
    a.planned?.distance_m ? formatDistance(a.planned.distance_m, a.discipline_code) : null,
  ].filter((x): x is string => x != null && x !== "—");
  const conFeedback =
    a.athlete_rpe != null || Boolean(a.athlete_feeling) || Boolean(a.athlete_feedback);

  return (
    // La misma sesión que su tarjeta en «Hoy» (`components/hoy/hoy-screen.tsx`).
    <Compartido nombre={`sesion-${a.id}`}>
      <SesionConEstado id={a.id} status={a.status} esHoy={esHoy} pendientesDelDia={pendientesDelDia}>
      <DeslizarLaSesion>
      <Card className={cn("p-0", styles.tarjeta)} data-disciplina={discipline ?? undefined}>
        <div className="p-4 sm:p-5">
          {/* Icono + disciplina en su color · el chip de estado. */}
          <div className="flex items-center justify-between gap-3">
            <div
              className={cn(
                "flex min-w-0 items-center gap-2 text-[length:var(--fs-4)] font-semibold",
                sportFg,
              )}
            >
              <SportIcon discipline={discipline} className="size-[18px] shrink-0" aria-hidden />
              {expectedMeta && !tituloEsLaDisciplina ? (
                <span className="truncate">{expectedMeta.label}</span>
              ) : null}
            </div>
            <ChipDeLaSesion
              className="shrink-0"
              servidor={
                <Badge tone={estado.tone} title={estado.title}>
                  {estado.label}
                </Badge>
              }
              hecho={<Badge tone="success">Hecho</Badge>}
              pendiente={<Badge tone={COMPLIANCE_TONE.pending}>{COMPLIANCE_LABEL.pending}</Badge>}
            />
          </div>

          <h3 className="mt-2 text-[length:var(--fs-6)] leading-tight font-bold tracking-[-0.015em] text-[color:var(--color-fg)]">
            {/* Con su tipo en la misma línea: «Carrera · Series» (`lib/workouts/tipo-de-entreno.ts`). */}
            {tituloConTipo(a.title, a.tipo)}
          </h3>

          {a.sin_datos_del_reloj && <SinDatosDelReloj conIntervals={conIntervals} className="mt-1" />}

          {/* Pendiente: «53 min · 3100 m». Hecha: plan → hecho, lo hecho en
              tinta y lo planificado en gris. */}
          {!conHecho ? (
            meta.length > 0 ? (
              <p className="mt-1.5 text-[length:var(--fs-4-5)] text-[color:var(--color-fg-subtle)]">
                {meta.join(" · ")}
              </p>
            ) : null
          ) : (
          <dl className="mt-3 flex flex-col gap-1 text-[length:var(--fs-4-5)]">
            <MetricRow
              label="Tiempo"
              actual={primary?.moving_time_s ?? null}
              planned={a.planned?.duration_s || null}
              format={(n) => formatDuration(n ?? null)}
              segunPlan={a.sin_datos_del_reloj}
            />
            <MetricRow
              label="Distancia"
              actual={primary?.distance_m ?? null}
              planned={a.planned?.distance_m ?? null}
              format={(n) => formatDistance(n ?? null, a.discipline_code)}
              segunPlan={a.sin_datos_del_reloj}
            />
            <MetricRow
              label="Pulso medio"
              actual={primary?.average_heartrate ?? null}
              planned={null}
              format={(n) => formatHR(n ?? null)}
            />
          </dl>
          )}

          {a.structure && (
            <div className="mt-4">
              <WorkoutProfile structure={a.structure} height={56} />
            </div>
          )}

          {/* La sesión como la escribió el entrenador, sin rótulo encima. */}
          {a.bloques ? (
            <EntrenoPorBloquesVista entreno={a.bloques} className="mt-4" />
          ) : a.description && a.description.trim() !== a.title.trim() ? (
            <p className="mt-4 text-[length:var(--fs-4)] whitespace-pre-wrap text-[color:var(--color-fg)]">
              {a.description}
            </p>
          ) : null}

          {/* La fuerza no tiene `structure` (ese modelo es de zonas y distancias),
              así que sus ejercicios van aparte. `a.description` sigue arriba: es
              la dosis en el formato literal del entrenador y no se sustituye. */}
          <StrengthList items={a.strength} />

          {primary && (
            <ActualLink match={primary} expectedDiscipline={discipline} />
          )}

          {/* Lo que apuntó él: una línea gris (RPE · sensación) y su nota. */}
          {conFeedback && (
            <div className="mt-3 text-[length:var(--fs-4)] text-[color:var(--color-fg)]">
              {(a.athlete_rpe != null || a.athlete_feeling) && (
                <p className="flex flex-wrap items-center gap-x-2 text-[color:var(--color-fg-muted)]">
                  {a.athlete_rpe != null && <span>RPE {a.athlete_rpe}/10</span>}
                  {a.athlete_rpe != null && a.athlete_feeling && <span aria-hidden>·</span>}
                  {a.athlete_feeling && (
                    <span className="inline-flex items-center gap-1">
                      <IconoDeSensacion sensacion={a.athlete_feeling} className="size-4" />
                      {FEELING_LABEL[a.athlete_feeling]}
                    </span>
                  )}
                </p>
              )}
              {a.athlete_feedback && (
                <p className="mt-1 whitespace-pre-wrap">{a.athlete_feedback}</p>
              )}
            </div>
          )}

          {/* Siendo hoy y pendiente, «Hecho según el plan» va aquí, grande y
              a todo el ancho (y fijo abajo en el móvil si es la única de hoy).
              Es hijo DIRECTO de la tarjeta a propósito: un `sticky` solo se
              mueve dentro de su padre. */}
          <MarcarHechoDeLaTarjeta lugar="bloque" />

          {/* Acciones de estado. «Marcar hecho» confirma con un aviso y
              «Deshacer»; «Saltar» y «Reabrir» se ven en el chip al revalidar.
              El fallo siempre avisa. */}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <MarcarHechoDeLaTarjeta lugar="fila" />
            <AssignmentActionForm
              action={updateAssignmentStatus}
              className="flex flex-wrap gap-1.5"
            >
              <input type="hidden" name="id" value={a.id} />
              {/* Saltar algo ya hecho (u omitido) no tiene sentido: para eso está «Reabrir». */}
              {a.status === "planned" && (
                <BotonDeEstado
                  valor="skipped"
                  icono={<SkipForward className="size-3.5" aria-hidden />}
                  variante="outline"
                >
                  Saltar
                </BotonDeEstado>
              )}
              {a.status !== "planned" && (
                <BotonDeEstado
                  valor="planned"
                  icono={<RotateCcw className="size-3.5" aria-hidden />}
                  variante="ghost"
                >
                  Reabrir
                </BotonDeEstado>
              )}
            </AssignmentActionForm>
            {alReloj && a.status === "planned" && (
              <EnviarAlReloj desde={a.scheduled_date} ariaLabel={`Enviar «${a.title}» al reloj`} />
            )}
          </div>

          {/* Feedback. Sin el triángulo nativo de <details>: el chevron del
              sistema, que gira al abrir. Se despliega sin saltar
              (`.desplegable`, en app/globals.css). */}
          <details className="desplegable group mt-2">
            <summary className="-ml-1 inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-[var(--radius-md)] px-1 text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)] select-none pulsable hover:text-[color:var(--color-fg)] [&::-webkit-details-marker]:hidden">
              {conFeedback ? "Editar RPE y nota" : "Añadir RPE y nota"}
              <ChevronDown
                className="size-4 transition-transform duration-base ease-out group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <AssignmentActionForm
              action={saveAssignmentFeedback}
              successMessage="Feedback guardado"
              className="mt-2 flex flex-col gap-2 rounded-md border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-2)] p-3"
            >
              <input type="hidden" name="id" value={a.id} />
              <label className="flex items-center gap-2 text-xs text-[color:var(--color-fg)]">
                <span className="w-24 shrink-0 text-[color:var(--color-fg-muted)]">
                  RPE (0-10)
                </span>
                <select
                  name="rpe"
                  defaultValue={
                    a.athlete_rpe != null ? String(a.athlete_rpe) : ""
                  }
                  // 16 px: por debajo, iOS amplía la página al tocar el campo.
                  // `min-h-11`: 44 de alto, el suelo táctil (medía 54×32).
                  className="min-h-11 cursor-pointer rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2 py-1 text-base text-[color:var(--color-fg)]"
                >
                  <option value="">—</option>
                  {Array.from({ length: 11 }, (_, i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </label>
              {/* Las cinco caras, de 44 × 44 (eran 38 × 34). Con el rótulo al
                  lado necesitan 96 + 8 + 236 = 340 px y en la tarjeta del día
                  hay 268 a 360 de ventana (298 a 390): antes de hoy la fila se
                  salía de la caja y la recortaba la página. Ahora, si no
                  caben, bajan a su propia línea (`flex-wrap`), donde sí. */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--color-fg)]">
                <span className="w-24 shrink-0 text-[color:var(--color-fg-muted)]">
                  Cómo te ha ido
                </span>
                <div className="flex gap-1">
                  {(
                    ["very_bad", "bad", "normal", "good", "very_good"] as const
                  ).map((f) => (
                    <label
                      key={f}
                      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] pulsable has-[:checked]:border-[color:var(--color-fg)] has-[:checked]:bg-[color:var(--color-surface-2)]"
                      title={FEELING_LABEL[f]}
                    >
                      <input
                        type="radio"
                        name="feeling"
                        value={f}
                        defaultChecked={a.athlete_feeling === f}
                        className="sr-only"
                      />
                      <IconoDeSensacion sensacion={f} className="size-5" strokeWidth={1.75} />
                    </label>
                  ))}
                </div>
              </div>
              <textarea
                name="feedback"
                defaultValue={a.athlete_feedback ?? ""}
                rows={2}
                placeholder="Notas: cómo estuvo el entreno, sensaciones, condiciones..."
                className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-base text-[color:var(--color-fg)] placeholder:text-[color:var(--color-fg-subtle)]"
              />
              {dolor !== undefined && (
                <div>
                  <CampoDolor id={a.id} guardado={dolor} lesiones={lesionesDelDolor} />
                </div>
              )}
              <Button
                type="submit"
                variant="brand"
                size="sm"
                formAware
                className="self-end"
              >
                Guardar
              </Button>
            </AssignmentActionForm>
          </details>
        </div>
      </Card>
      </DeslizarLaSesion>
      </SesionConEstado>
    </Compartido>
  );
}

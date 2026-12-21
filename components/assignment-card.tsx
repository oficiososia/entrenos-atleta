import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Compartido, IR_AL_DETALLE } from "@/components/layout/transiciones";
import { ChevronRight, RotateCcw, SkipForward } from "lucide-react";

import { type AthleteAssignment, type ActividadLite } from "@/lib/athlete/queries";
import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import { DISCIPLINE_META, sportToDiscipline } from "@/lib/actividades/discipline";
import { formatPercent } from "@/lib/actividades/format";
import { Badge } from "@/components/ui/badge";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";
import { COMPLIANCE_SWATCH, type ComplianceSwatch } from "@/components/calendario/compliance";
import {
  BotonDeEstado,
  ChipDeLaSesion,
  MarcarHechoDeLaTarjeta,
  SesionConEstado,
} from "@/components/agenda/estado-de-la-sesion";
import { StrengthList } from "@/components/strength-list";
import { buttonClassName } from "@/components/ui/button-clases";
import { SPORT_COLOR, SportIcon } from "@/components/icons/sport";
import { PerfilDeZonas } from "@/components/hoy/perfil-de-zonas-vista";
import { NotaDelEntrenadorVista } from "@/components/hoy/nota-del-entrenador";
import { FeedbackSheet } from "@/components/hoy/feedback-sheet";
import { EntrenoPorBloquesVista } from "@/components/entreno-por-bloques";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import { cn } from "@/lib/utils";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import { cifrasDeLaAsignacion, fuenteDeLaAsignacion, type CifraDeSesion } from "@/lib/workouts/cifras-de-la-sesion";
import { updateAssignmentStatus } from "@/app/(app)/actions";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { BotonDelAcordeon, CuerpoDelAcordeon } from "@/components/agenda/acordeon-del-dia";
import { DeslizarLaSesion } from "@/components/agenda/deslizar-la-sesion";
import { EnviarAlReloj } from "@/components/intervals-icu/enviar-al-reloj";
import { DescargarParaMiReloj } from "@/components/descargar-al-reloj/descargar-para-mi-reloj";
import { formatosParaElReloj } from "@/lib/descargar-al-reloj/disponible";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { SubirActividad } from "@/components/actividades/subir-actividad";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import styles from "./assignment-card.module.css";

/**
 * assignment-card.tsx — UNA sesión en el detalle del día
 * (`app/(app)/calendario/dia/[date]/page.tsx`, su único consumidor), con la
 * dirección «Amanecer» (2-nov-2026, `docs/marca/AMANECER.md`, fase 3): una pila
 * de tarjetas de vidrio sobre el cielo, cada cosa UNA vez.
 *
 *   1. EL HÉROE: disciplina en su color · el chip de estado; el título en
 *      grande; las cifras grandes (pendiente, lo planificado; hecha, lo hecho
 *      con lo planificado debajo) y el perfil de zonas, el MISMO de «Hoy»
 *      (`components/hoy/perfil-de-zonas-vista.tsx`).
 *   2. LA NOTA DEL ENTRENADOR, si escribió algo ANCLADO a esta sesión
 *      (`leerNotasDeLasSesiones`): la misma tarjeta que la nota de «Hoy».
 *   3. «La sesión, paso a paso»: los bloques con la raya de su zona
 *      (`entreno-por-bloques.tsx`), o su texto, y la fuerza.
 *   4. «¿Cómo te ha ido?»: la MISMA hoja de feedback de «Hoy»
 *      (`components/hoy/feedback-sheet.tsx`) puesta en línea. Una sesión
 *      pendiente de un día que aún no ha llegado no la pide.
 *   5. «Marcar hecho» en oro, optimista y con «Deshacer»
 *      (`components/agenda/estado-de-la-sesion.tsx`, por contexto: esta pieza
 *      es de servidor). Siendo HOY y pendiente es el grande, y si es la única
 *      pendiente del día se queda fija abajo en el móvil mientras la sesión
 *      está a la vista (es hijo DIRECTO de la pila: un `sticky` solo se mueve
 *      dentro de su padre). Debajo, «Saltar»/«Reabrir» y «Enviar al reloj».
 *
 * Pendiente, la sesión también se marca deslizándola a la derecha o se salta
 * a la izquierda (`components/agenda/deslizar-la-sesion.tsx`, que pulsa estos
 * mismos botones). «El grupo hoy» del boceto no está: el grupo social aún no
 * vive en `main`.
 */

/**
 * El ÚNICO chip de estado de la sesión. El cumplimiento manda (es la
 * comparación plan → hecho, con las etiquetas y tonos del calendario,
 * `COMPLIANCE_SWATCH`) y solo lo sustituyen los estados que el cumplimiento no
 * puede contar: «Omitido» (lo saltó él) y «Hecho» cuando está hecha sin nada
 * con lo que comparar — la misma palabra que «Hoy» y que el chip optimista.
 */
function chipDeEstado(
  status: AthleteAssignment["status"],
  compliance: AthleteAssignment["compliance"],
): { label: string; tone: ComplianceSwatch["tone"]; title?: string } {
  if (status === "skipped") return { label: "Omitido", tone: "warning" };
  if (
    (status === "completed" && (compliance.kind === "pending" || compliance.kind === "sin-dato"))
  ) {
    return { label: "Hecho", tone: "success" };
  }
  const swatch = COMPLIANCE_SWATCH[compliance.kind];
  const pct = compliance.pct != null ? ` · ${formatPercent(compliance.pct)}` : "";
  return {
    label: `${swatch.label}${pct}`,
    tone: swatch.tone,
    title:
      compliance.pct != null
        ? `${formatPercent(compliance.pct)} sobre ${
            compliance.basis === "distance" ? "la distancia" : "el tiempo"
          } planificado`
        : undefined,
  };
}

/**
 * Las cifras grandes del héroe, las MISMAS que las de «Hoy»
 * (`lib/workouts/cifras-de-la-sesion.ts`): pendiente, lo planificado; hecha,
 * lo hecho con lo planificado debajo; marcada sin datos del reloj, el plan con
 * «≈». El número va grande y la unidad pequeña; lo que no tiene dato no sale.
 */
function Cifras({ cifras }: { cifras: CifraDeSesion[] }) {
  if (cifras.length === 0) return null;
  return (
    <CifrasClave grande sinMarco className={styles.cifras}>
      {cifras.map((c) => (
        <CifraClave
          key={c.etiqueta + c.unidad}
          etiqueta={c.etiqueta}
          valor={`${c.segunPlan ? "≈" : ""}${c.valor} ${c.unidad}`.trim()}
          // Lo supuesto ni cuenta ni se pinta como medido.
          cuenta={!c.segunPlan}
          atenuado={c.segunPlan}
        />
      ))}
    </CifrasClave>
  );
}

/**
 * El enlace a la actividad con la que casó: terciario, de una línea, y el
 * aviso si es de otra disciplina.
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
        className="-ml-1 inline-flex min-h-11 items-center gap-0.5 rounded-[var(--radius-md)] px-1 text-[length:var(--fs-4)] font-semibold text-[color:var(--color-fg)] underline underline-offset-4 pulsable"
      >
        Ver la actividad
        <ChevronRight className="size-4 text-[color:var(--color-fg-subtle)]" aria-hidden />
      </Link>
      {mismatched && <Badge tone="warning">Disciplina distinta</Badge>}
    </div>
  );
}

/** El rótulo pequeño en mayúsculas de cada tarjeta de la pila. */
function Rotulo({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className="rotulo">
      {children}
    </h3>
  );
}

export function AssignmentCard({
  a,
  nota = null,
  nombre = null,
  dolor,
  lesionesDelDolor,
  conIntervals = false,
  alReloj = false,
  esHoy = false,
  pideFeedback = true,
  pendientesDelDia = 0,
  rangosDeZona,
  previsualizacion = null,
  subirActividad = false,
}: {
  a: AthleteAssignment;
  /**
   * ¿Se ofrece «Subir actividad» (el .FIT a mano, 21-dic-2026) cuando la sesión
   * no tiene actividad? Lo decide quien la pinta: no en un día que aún no ha llegado.
   */
  subirActividad?: boolean;
  /**
   * HUECO de la previsualización por disciplina (estilo iPhone, 20-dic-2026):
   * va justo debajo de la cabecera. Lo enchufa el integrador con
   * `<PrevisualizacionDeSesion sesion={a} />` (`components/previsualizacion/`);
   * aquí no se reimplementa. Sin ella, no se pinta nada.
   */
  previsualizacion?: ReactNode;
  /** Lo que escribió su entrenador sobre ESTA sesión, o `null`. */
  nota?: NotaDelEntrenador | null;
  /** Su nombre de pila, para el sello de «hecho». */
  nombre?: string | null;
  /** ¿Es una sesión de hoy (`todayIso()`)? Con `pendientesDelDia`, decide cómo se presenta «Marcar hecho». */
  esHoy?: boolean;
  /** ¿Se pide «¿Cómo te ha ido?»? No en una pendiente de un día que aún no ha llegado. */
  pideFeedback?: boolean;
  /** Cuántas sesiones del día siguen pendientes, contando esta. */
  pendientesDelDia?: number;
  /** Cada zona en su ritmo o vatios, por deporte (`rangosDeZonaPorDeporte`); sin umbral, sin rangos. */
  rangosDeZona?: Partial<Record<"natacion" | "ciclismo" | "carrera", Record<string, string>>>;
  /** ¿Se ofrece «Enviar al reloj»? Lo decide quien la pinta (lo pasado no se manda). */
  alReloj?: boolean;
  /** ¿Tiene intervals.icu conectado? Decide si «Sin datos del reloj» lleva «Cómo grabarlo». */
  conIntervals?: boolean;
  /** Con lesión abierta, el dolor ya apuntado (o `null`); `undefined` = no se pide. */
  dolor?: number | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
}) {
  const expectedMeta = a.discipline_code ? DISCIPLINE_META[a.discipline_code] : null;
  const primary = a.actividades_emparejadas[0]?.activity ?? null;
  // «Según tu reloj» · «De tu reloj, sin cifras» (`fuenteDeLoHecho`).
  const fuente = fuenteDeLaAsignacion(a);
  const estado = chipDeEstado(a.status, a.compliance);

  const discipline = a.discipline_code;
  const sportFg = discipline ? SPORT_COLOR[discipline] : "text-[color:var(--color-fg-muted)]";
  // Título «Ciclismo» bajo la disciplina «Ciclismo»: el nombre se dice una vez
  // (queda el icono en su color y el título).
  const tituloEsLaDisciplina =
    expectedMeta != null &&
    a.title.trim().toLocaleLowerCase("es") === expectedMeta.label.toLocaleLowerCase("es");
  const conPasos =
    a.bloques != null ||
    (a.description.trim() !== "" && a.description.trim() !== a.title.trim()) ||
    a.strength.length > 0;
  const idTitulo = `sesion-${a.id}-titulo`;
  // Las piezas de la columna izquierda en el iPad (ver `.pasos` en el CSS):
  // héroe, nota, feedback, el «Hecho» grande (hoy y pendiente) y la fila de acciones.
  const filas = 2 + (nota ? 1 : 0) + (pideFeedback ? 1 : 0) + (esHoy && a.status === "planned" ? 1 : 0);

  return (
    // La misma sesión que su tarjeta en «Hoy» (`components/hoy/hoy-screen.tsx`).
    <Compartido nombre={`sesion-${a.id}`}>
      <SesionConEstado id={a.id} status={a.status} esHoy={esHoy} pendientesDelDia={pendientesDelDia} titulo={a.title}>
        <DeslizarLaSesion>
          <article aria-labelledby={idTitulo} style={{ "--filas": filas } as CSSProperties}>
            {/* Las tarjetas entran una detrás de otra al abrir el día. */}
            <EntradaEscalonada className={styles.sesion}>
            {/* 1 · El héroe. */}
            {/* Estilo iPhone: la cabecera de marca (`.heroe` en su CSS). */}
            <section className={cn("vidrio relleno-tarjeta", styles.heroe)}>
              <div className={cn("flex items-center justify-between gap-3", styles.heroeFila)}>
                <span className={cn(styles.disciplina, sportFg)}>
                  <SportIcon discipline={discipline} className="size-[18px] shrink-0" aria-hidden />
                  {expectedMeta && !tituloEsLaDisciplina ? (
                    <span className="truncate">{expectedMeta.label}</span>
                  ) : null}
                </span>
                <ChipDeLaSesion
                  className="shrink-0"
                  servidor={
                    <Badge tone={estado.tone} title={estado.title}>
                      {estado.label}
                    </Badge>
                  }
                  hecho={<Badge tone="success">Hecho</Badge>}
                  pendiente={<Badge tone={COMPLIANCE_SWATCH.pending.tone}>{COMPLIANCE_SWATCH.pending.label}</Badge>}
                />
              </div>

              <h2 id={idTitulo} className={styles.titulo}>
                {/* Con su tipo en la misma línea: «Carrera · Series» (`lib/workouts/tipo-de-entreno.ts`). */}
                {tituloConTipo(a.title, a.tipo)}
              </h2>

              {a.sin_datos_del_reloj && <SinDatosDelReloj conIntervals={conIntervals} className="mt-1" />}

              <Cifras cifras={cifrasDeLaAsignacion(a)} />
              {fuente && (
                <p className="mt-1 text-[length:var(--fs-2)] text-[color:var(--color-fg-muted)]">{fuente}</p>
              )}

              {a.structure && <PerfilDeZonas structure={a.structure} className={styles.perfil} />}

              {primary && <ActualLink match={primary} expectedDiscipline={discipline} />}
              {!primary && subirActividad && a.status !== "skipped" && (
                <SubirActividad asignacionId={a.id} dia={a.scheduled_date} variante="outline" className="mt-3 self-start" />
              )}

              {/* Con varias sesiones en el día, una desplegada a la vez (QA 9-nov,
                  X-09): `acordeon-del-dia.tsx`. Con una, no sale. */}
              <BotonDelAcordeon id={a.id} titulo={a.title} />
            </section>

            <CuerpoDelAcordeon id={a.id}>
            {/* 1b · HUECO · la previsualización por disciplina (ver la prop). */}
            {previsualizacion ? (
              <section className={styles.previsualizacion} aria-label="Cómo es la sesión">
                {previsualizacion}
              </section>
            ) : null}

            {/* 2 · Lo que le dijo su entrenador de esta sesión. */}
            <NotaDelEntrenadorVista nota={nota} />

            {/* 3 · La sesión como la escribió el entrenador. */}
            {conPasos && (
              <section className={cn("vidrio relleno-tarjeta", styles.pasos)}>
                <Rotulo>La sesión, paso a paso</Rotulo>
                {a.bloques ? (
                  <EntrenoPorBloquesVista entreno={a.bloques} className="mt-2" rangos={discipline ? rangosDeZona?.[discipline] : undefined} />
                ) : a.description.trim() && a.description.trim() !== a.title.trim() ? (
                  <p className="mt-2 text-[length:var(--fs-4-5)] whitespace-pre-wrap text-[color:var(--color-fg)]">
                    {a.description}
                  </p>
                ) : null}
                {/* La fuerza no tiene `structure` (ese modelo es de zonas y
                    distancias), así que sus ejercicios van aparte. */}
                <StrengthList items={a.strength} />
                {/* Fuerza guiada: serie a serie, con descanso y lo hecho guardado. */}
                {a.strength.length > 0 && a.status === "planned" ? (
                  <Link href={`/fuerza/${a.id}`} className={buttonClassName({ className: "mt-3 w-full" })}>
                    Empezar la fuerza guiada
                  </Link>
                ) : null}
              </section>
            )}
            {/* Sin pasos escritos, «Ver la sesión» no puede abrir un hueco
                vacío: lo dice (QA 9-nov, A-20). */}
            {!conPasos && (
              <p className={cn("vidrio relleno-tarjeta", styles.sinPasos)}>
                Tu entrenador no ha detallado los pasos de esta sesión.
              </p>
            )}

            {/* 4 · ¿Cómo te ha ido? La hoja de «Hoy», en línea. */}
            {pideFeedback && (
              <section className={cn("vidrio relleno-tarjeta")} aria-labelledby={`${idTitulo}-fb`}>
                <Rotulo id={`${idTitulo}-fb`}>¿Cómo te ha ido?</Rotulo>
                <FeedbackSheet
                  enLinea
                  target={{
                    id: a.id,
                    title: a.title,
                    when: "",
                    rpe: a.athlete_rpe,
                    feeling: a.athlete_feeling,
                    feedback: a.athlete_feedback,
                  }}
                  dolor={dolor}
                  lesionesDelDolor={lesionesDelDolor}
                />
              </section>
            )}

            {/* 5 · «Marcar hecho» en oro: grande siendo hoy (y fijo abajo en el
                móvil si es la única pendiente), en la fila si no. */}
            <MarcarHechoDeLaTarjeta lugar="bloque" nombre={nombre} />

            <div className={styles.acciones}>
              <MarcarHechoDeLaTarjeta lugar="fila" nombre={nombre} />
              <AssignmentActionForm action={updateAssignmentStatus} className="flex flex-wrap gap-1.5">
                <input type="hidden" name="id" value={a.id} />
                {/* Saltar algo ya hecho (u omitido) no tiene sentido: para eso está «Reabrir». */}
                {/* Terciarios los dos, como «Enviar al reloj» de al lado: misma
                    altura, mismo icono y sin borde (QA 9-nov, A-22). */}
                {a.status === "planned" && (
                  <BotonDeEstado valor="skipped" icono={<SkipForward className="size-4" aria-hidden />} variante="tertiary" iconoClassName="size-4" contexto={a.title}>
                    Saltar
                  </BotonDeEstado>
                )}
                {a.status !== "planned" && (
                  <BotonDeEstado valor="planned" icono={<RotateCcw className="size-4" aria-hidden />} variante="tertiary" iconoClassName="size-4" contexto={a.title}>
                    Reabrir
                  </BotonDeEstado>
                )}
              </AssignmentActionForm>
              {alReloj && a.status === "planned" && (
                <EnviarAlReloj desde={a.scheduled_date} ariaLabel={`Enviar «${a.title}» al reloj`} />
              )}
              {/* El fichero para importarlo a mano (.FIT/.ZWO): `components/descargar-al-reloj/`.
                  Sin pasos, una línea que dice por qué; en la fuerza, nada. */}
              {a.status === "planned" && (
                <DescargarParaMiReloj
                  id={a.id}
                  titulo={a.title}
                  disponibilidad={formatosParaElReloj(a)}
                  className="basis-auto [&:is(p)]:basis-full"
                />
              )}
            </div>

            {/* 6 · Estilo iPhone: «¿Cómo te ha ido?» fijo abajo en el móvil, en
                una sesión ya hecha (u omitida) que aún no lo tiene contado. Es
                un enlace a la tarjeta de arriba: no cambia nada de lo que se
                guarda. Pendiente, el que va fijo es «Marcar hecho». */}
            {pideFeedback && a.status !== "planned" && a.athlete_rpe == null ? (
              <a href={`#${idTitulo}-fb`} className={cn("pulsable lg:hidden", styles.comoFue)}>
                ¿Cómo te ha ido?
              </a>
            ) : null}
            </CuerpoDelAcordeon>
            </EntradaEscalonada>
          </article>
        </DeslizarLaSesion>
      </SesionConEstado>
    </Compartido>
  );
}

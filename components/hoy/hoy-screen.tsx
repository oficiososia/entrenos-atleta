"use client";

import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Moon,
  RotateCcw,
  SkipForward,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";

// Desde `ui/toast`, NO desde `ui/app-shell`: importarlo de app-shell arrastra
// `shell.module.css` al grafo de cliente de esta pantalla, y Turbopack funde en
// un mismo chunk todo el CSS que cuelga del mismo grafo. Resultado medido: el
// CSS de «Hoy» (133 de 151 reglas) viajaba BLOQUEANTE en las 8 pantallas.
import { useToast } from "@/components/ui/toast";
import { Sheet } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { MainAside } from "@/components/layout/layouts";
import { SportIcon } from "@/components/icons/sport";
import { WorkoutProfile } from "@/components/workout-profile";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { updateAssignmentStatus } from "@/app/(app)/actions";
import { disciplineColor } from "@/lib/design/tokens";
import { EntrenoPorBloquesVista } from "@/components/entreno-por-bloques";
import { formatRest, formatStrengthDose } from "@/lib/athlete/strength";
import { cn } from "@/lib/utils";
import type { AthleteAssignment } from "@/lib/athlete/queries";

import { AjusteCalorBanner } from "./ajuste-calor-banner";
import { esSesionContinua } from "./ajuste-calor";
import { FeedbackSheet, type FeedbackTarget } from "./feedback-sheet";
import { MandarAMiRelojHoy } from "./mandar-a-mi-reloj-hoy";
import { opcionesParaMandar } from "./mandar-a-mi-reloj";
import {
  COMPLIANCE_LABEL,
  type HeroView,
  type HoyView,
  type ListItem,
  type WeekKpi,
} from "./types";
import styles from "./hoy.module.css";

/**
 * Pantalla «Hoy» — promovida desde `app/preview-diseno/full/full-app.tsx`.
 *
 * Diferencias con el banco de pruebas, todas por la misma razón (esto ya no es
 * una maqueta, es la app):
 *
 *  · **No monta el `AppShell`.** La cabecera, la barra de pestañas y el
 *    `ToastProvider` los pone `app/(app)/layout.tsx`. Aquí solo va el cuerpo.
 *  · **La tira de días son enlaces `?day=`,** no estado de React. Ese filtro ya
 *    existía en la pantalla anterior: es navegable, compartible y funciona sin
 *    JS. El botón con `useState` del prototipo perdía las tres cosas.
 *  · **Los botones de estado son formularios nativos** contra
 *    `updateAssignmentStatus`, la misma action que ya usaba la agenda.
 *
 * Este fichero PINTA. Todo número viene ya masticado por `view-model.ts`, que
 * a su vez solo llama a funciones que ya existían en `lib/athlete/*`.
 */

/** El rótulo de cada cifra de la semana (la cifra ya trae su unidad). */
const KPI_LABEL: Record<WeekKpi["key"], string> = {
  entrenos: "Entrenos",
  tiempo: "Tiempo",
  desnivel: "Desnivel",
  tss: "Carga",
};

/**
 * Una cifra con sus unidades en pequeño: «1h 30min» → 1 h 30 min, con los
 * números en la tinta y el tamaño del sitio y las letras un escalón abajo.
 * Solo PINTA el texto que ya llega formateado del view-model; no recalcula
 * nada. Sin un solo dígito (el «—»), el texto va tal cual.
 */
function Cifra({ texto }: { texto: string }) {
  if (!/\d/.test(texto)) return <>{texto}</>;
  const partes = texto.split(/(\d+(?:[.,]\d+)*)/).filter(Boolean);
  return (
    <>
      {partes.map((p, i) =>
        /^\d/.test(p) ? (
          <span key={i}>{p}</span>
        ) : (
          <span key={i} className={styles.unidad}>
            {p}
          </span>
        ),
      )}
    </>
  );
}

const COMPLIANCE_TONE: Record<
  AthleteAssignment["compliance"]["kind"],
  "success" | "warning" | "offrange" | "danger" | "info" | "default"
> = {
  ok: "success",
  partial: "warning",
  off: "offrange",
  missed: "danger",
  "sin-dato": "default",
  pending: "default",
  unplanned: "info",
};

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

export function HoyScreen({
  view,
  banner,
  dolor = null,
  lesionesDelDolor = [],
  children,
}: {
  view: HoyView;
  /** «Dónde entrenar hoy», construido en el servidor. Ver dónde se pinta. */
  banner?: React.ReactNode;
  /**
   * Con una lesión abierta, la hoja pide el «Dolor 0-10»: el ya apuntado por
   * sesión. `null` = sin lesión (o sin la migración): la hoja no lo pide.
   */
  dolor?: Readonly<Record<string, number>> | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
  /** Bloques de servidor que se apilan al final (mini-PMC). */
  children?: React.ReactNode;
}) {
  const [sheetFor, setSheetFor] = useState<FeedbackTarget | null>(null);
  // Lo que se puede mandar al reloj: el día en foco y/o lo que queda de semana.
  const paraMandar = opcionesParaMandar(view);
  const toast = useToast();

  const close = useCallback(() => setSheetFor(null), []);
  const saved = useCallback(() => {
    setSheetFor(null);
    toast.show("Feedback enviado a tu entrenador");
  }, [toast]);

  /**
   * LA MITAD QUE MANDA. El entreno del día, con la tira de siete días encima
   * —que es su selector— y sus franjas debajo.
   *
   * «Esta semana» (el resumen con kpis y TSS) bajó el 25-oct a la mitad que
   * acompaña, encabezando «Toda la semana». Antes iba lo primero, y en el
   * móvil el entreno de hoy empezaba a ~520px: lo primero que se leía era un
   * «0 min de 5h 5min», no lo que toca hacer. Ahora, tras el título, va la
   * tira y justo debajo el entreno.
   */
  const principal = (
    <div className={styles.col}>
      <DayStrip view={view} />

      {/* `key` por día: al tocar otro día de la tira el bloque entra con el
          fundido corto de la casa (`.aparecer`) en vez de cambiar a golpe. */}
      <div key={view.focusIso} className="aparecer">
        {view.hero ? (
          <FocusBlock view={view} hero={view.hero} onFeedback={setSheetFor} />
        ) : (
          <RestDay view={view} />
        )}
      </div>

      {/* UN «Mandar a mi reloj»: abre una hoja con el día en foco y lo que
          queda de semana (antes, dos botones iguales; ver mandar-a-mi-reloj.ts). */}
      <MandarAMiRelojHoy opciones={paraMandar} />

      {/* Ajuste de ritmo por calor — solo carrera, solo HOY (la ubicación y el
          WBGT son de "ahora mismo", no tienen sentido para un `?day=` que no
          sea hoy) y solo si queda por hacer. `paceTargetSKm` ya viene `null`
          si la disciplina no es carrera o si la sesión no tiene distancia
          planificada, así que ese único check basta como puerta. El propio
          `AjusteCalorBanner` pide el permiso de ubicación y no pinta nada si
          no lo hay, si el día está fresco, o si algo falla — ver su cabecera. */}
      {view.hero &&
        !view.hero.done &&
        view.focusIsToday &&
        view.hero.discipline === "carrera" && (
          <AjusteCalorBanner
            ritmoObjetivoSKm={view.hero.paceTargetSKm}
            esContinua={esSesionContinua(view.hero.structure)}
          />
        )}

      {/* Debajo del entreno en foco y no encima: primero QUÉ toca, después
          DÓNDE hacerlo. Y solo si está por hacer — a quien ya ha entrenado no
          se le ofrece buscar sitio.

          Llega YA CONSTRUIDO desde el servidor porque para saber si ofrecer
          tramos hay que traducir la sesión a metros, y eso necesita las zonas
          del atleta: no es algo que deba viajar al cliente. */}
      {view.hero && !view.hero.done && banner}
    </div>
  );

  /**
   * LA MITAD QUE ACOMPAÑA. «Esta semana» (el resumen), «Toda la semana» —la
   * lista con el cumplimiento de cada sesión— y la carga de 28 días, que llega como `children` desde el
   * servidor.
   */
  const acompanante = (
    <div className={styles.col}>
      <WeekCard view={view} />
      <RestOfWeek items={view.rest} />
      {children}
    </div>
  );

  return (
    <>
      {/**
       * ESCRITORIO: dos columnas, 2fr para el entreno y 1fr para la semana.
       *
       * Por qué el reparto es este y no el otro, que es la pregunta obvia:
       * `<MainAside>` pinta SIEMPRE la mitad principal antes que la
       * acompañante, a los tres anchos, porque es una rejilla de una sola
       * columna por debajo de 1024. Meter «Esta semana» y la tira de días en
       * la mitad acompañante —que es donde mejor caerían, con celdas de ~48px
       * en vez de ~101px— los mandaría DEBAJO del entreno a 390px, y el
       * contrato pide que la captura de móvil salga idéntica a la línea base.
       * Así que el corte se hace en el único sitio donde el orden de lectura
       * de móvil se conserva intacto: todo lo que ya iba antes del hero se
       * queda con él en la columna ancha, y lo que iba después pasa a la
       * estrecha.
       *
       * Lo que se gana igual: el entreno del día deja de compartir 1168px con
       * una lista de filas de 60px, la lista deja de obligar al ojo a cruzar
       * la pantalla, y la mini-PMC cae en una columna de 371px, muy por debajo
       * de su techo de 760.
       *
       * Y si no hay acompañante, no hay `<MainAside>`: una semana sin ninguna
       * sesión que listar dejaría una columna vacía de 371px, y un
       * `<MainAside>` sin acompañante es un div (PRIMITIVAS §1). En ese caso
       * la pantalla vuelve al flujo de siempre.
       */}
      {view.rest.length > 0 ? (
        <MainAside className={styles.split} aside={acompanante}>
          {principal}
        </MainAside>
      ) : (
        <>
          {principal}
          {acompanante}
        </>
      )}

      <Sheet open={sheetFor != null} onClose={close} label="Cómo fue el entreno">
        {sheetFor ? (
          // `key` por entreno: abrir la hoja de OTRA sesión no debe heredar ni
          // el RPE ni el error de la anterior.
          <FeedbackSheet
            key={sheetFor.id}
            target={sheetFor}
            dolor={dolor ? (dolor[sheetFor.id] ?? null) : undefined}
            lesionesDelDolor={lesionesDelDolor}
            onCancel={close}
            onSaved={saved}
          />
        ) : null}
      </Sheet>
    </>
  );
}

/* ─────────────────────────────────────────────────────────  Esta semana */

/**
 * «Esta semana»: el título con lo hecho a la derecha y, debajo, UNA rejilla de
 * cifras con filetes —dos por fila en el móvil, las cuatro en fila en tablet—
 * en vez de una línea de iconos con números. La carga contra el objetivo y la
 * tira de sesiones cierran la misma rejilla a todo el ancho: nada de tarjetas
 * dentro de la tarjeta.
 */
function WeekCard({ view }: { view: HoyView }) {
  const conCarga = view.targetTss != null;
  return (
    <section aria-label="Resumen de la semana" data-tour="hoy-semana">
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle}>
          Esta semana
          <span className={styles.sectionSub}>{view.weekRange}</span>
        </h2>
        <span className={`${styles.weekCount} tabular-nums`}>
          {view.doneCount}
          <span>/{view.weekCount} hechos</span>
        </span>
      </div>

      <div className={styles.stats}>
        {view.kpis.map((k) => (
          <div key={k.key} className={styles.stat}>
            <span className={styles.statLabel}>{KPI_LABEL[k.key]}</span>
            <span
              className={`${styles.statValue} tabular-nums`}
              title={k.segunPlan ? "Incluye lo planificado de entrenos sin datos del reloj" : undefined}
            >
              {k.segunPlan ? <span className={styles.segunPlan}>≈</span> : null}
              <Cifra texto={k.value} />
              {k.trend === "up" && (
                <span className={styles.trendUp}>
                  <TrendingUp className="size-3.5" aria-label="sube respecto a la semana pasada" />
                </span>
              )}
              {k.trend === "down" && (
                <span className={styles.trendDown}>
                  <TrendingDown className="size-3.5" aria-label="baja respecto a la semana pasada" />
                </span>
              )}
            </span>
            {/* «de 5h 5min» bajo el tiempo; el «entrenos» del recuento ya lo
                dice el rótulo. */}
            {k.key !== "entrenos" && k.suffix.trim() && (
              <span className={`${styles.statSub} tabular-nums`}>{k.suffix.trim()}</span>
            )}
          </div>
        ))}

        {(conCarga || view.segments.length > 0) && (
          <div className={cn(styles.stat, styles.statWide)}>
            {conCarga && (
              <>
                <div className={styles.tssLine}>
                  <span className={styles.statLabel}>Carga objetivo</span>
                  <span className="tabular-nums">
                    <b>
                      {view.actualTssSegunPlan ? <span className={styles.segunPlan}>≈</span> : null}
                      {view.actualTss}
                    </b>
                    <span className={styles.tssDe}> / {view.targetTss} TSS</span>
                    {view.tssPct != null && <span className={styles.tssPct}> · {view.tssPct}%</span>}
                  </span>
                </div>
                <div className={styles.tssTrack}>
                  <span
                    className={styles.tssFill}
                    style={{ width: `${Math.min(view.tssPct ?? 0, 100)}%` }}
                  />
                </div>
              </>
            )}

            {view.segments.length > 0 && (
              <div className={styles.segments} aria-hidden>
                {view.segments.map((s) => (
                  <span
                    key={s.id}
                    className={styles.segment}
                    style={{ background: s.color }}
                    title={s.label}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────  Tira de días */

function DayStrip({ view }: { view: HoyView }) {
  const activeRef = useRef<HTMLAnchorElement | null>(null);

  // Al montar (y cada vez que cambie el día en foco), centra la celda activa
  // dentro del contenedor con scroll. `block:"nearest"` evita que la página
  // se mueva verticalmente; `inline:"center"` centra la celda horizontalmente.
  //
  // Con una condición que antes no estaba: SOLO si la tira scrollea de verdad.
  // El scroll horizontal existe para los viewports por debajo de 360px, donde
  // los siete días con su suelo táctil de 44px suman 338px y no caben; de 640
  // para arriba el `overflow-x` se apaga en CSS y la tira no scrollea nunca.
  // Un `scrollIntoView` sobre un contenedor que no scrollea no es un no-op
  // inofensivo: el navegador sube por la cadena de ancestros buscando algo que
  // SÍ pueda desplazar, y el candidato es el área de scroll del shell — o sea
  // que la pantalla puede saltar sola nada más cargar. Se lo pregunta al
  // navegador (`scrollWidth > clientWidth`) en vez de deducirlo de un ancho:
  // es él quien lo sabe, y así la comprobación vale también para el usuario
  // que reduce la ventana a mano.
  useEffect(() => {
    const celda = activeRef.current;
    const tira = celda?.parentElement;
    if (!celda || !tira) return;
    if (tira.scrollWidth <= tira.clientWidth) return;

    celda.scrollIntoView({
      behavior: "instant",
      block: "nearest",
      inline: "center",
    });
  }, [view.days]);

  return (
    <nav className={styles.strip} aria-label="Días de la semana">
      {view.days.map((d) => {
        // Un segundo toque sobre el día ya seleccionado quita el filtro — la
        // misma regla que tenía la tira anterior.
        const href = d.isFocused ? "/" : `/?day=${d.iso}`;
        const isActive = d.isFocused || d.isToday;
        return (
          <Link
            key={d.iso}
            href={href}
            scroll={false}
            aria-current={d.isFocused ? "date" : undefined}
            title={d.eventLabel ?? undefined}
            className={cn(styles.day, d.isFocused && styles.dayOn)}
            ref={isActive ? activeRef : undefined}
          >
            <span className={styles.dayWd}>{d.weekday}</span>
            <span
              className={cn(
                styles.dayNum,
                d.isToday && styles.dayNumToday,
                d.eventLabel && styles.dayEvent,
              )}
            >
              {d.day}
            </span>
            <span className={styles.dayBarBox}>
              {d.barPx > 0 && (
                <span
                  className={styles.dayBar}
                  style={{ height: d.barPx, background: d.accent }}
                  aria-hidden
                />
              )}
            </span>
            <span className={styles.dayDur}>{d.durationLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ────────────────────────────────────────────────────────────────  Hero */

function SportTile({
  discipline,
  size = 28,
}: {
  discipline: AthleteAssignment["discipline_code"];
  size?: number;
}) {
  // El icono de la disciplina, SUELTO y en su color (un dato). Hasta el
  // rediseño premium iba dentro de un cuadradito tintado al 14 %: en una
  // lista de seis filas eran seis cuadraditos de colores, el patrón de
  // «interfaz generada». `size` sigue siendo la caja que ocupa, para que la
  // alineación de las filas no cambie.
  const color = disciplineColor(discipline);
  const icon = { width: size * 0.64, height: size * 0.64 };
  return (
    <span
      aria-hidden
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: size,
        height: size,
        color,
      }}
    >
      {discipline ? <SportIcon discipline={discipline} style={icon} /> : <Activity style={icon} />}
    </span>
  );
}

function FocusBlock({
  view,
  hero,
  onFeedback,
}: {
  view: HoyView;
  hero: HeroView;
  onFeedback: (t: FeedbackTarget) => void;
}) {
  const hasFeedback =
    hero.rpe != null || hero.feeling != null || !!hero.feedback;

  return (
    <div>
      {/* «En foco · …» solo cuando el día en foco NO es hoy, que es cuando
          hace falta decirlo (y ofrecer la vuelta). Siendo hoy, la propia
          tarjeta ya lo dice arriba («Hoy · domingo 25 oct») y el rótulo era
          la misma fecha dos veces seguidas. */}
      {!view.focusIsToday && (
        <div className={styles.focusRow}>
          <span className={styles.focusLabel}>
            En foco · {view.focusLabel}
          </span>
          <Link href="/" scroll={false} className={styles.backToToday}>
            <Icon name="atras" className="size-3.5" aria-hidden />
            Volver a hoy
          </Link>
        </div>
      )}

      <article
        data-tour="hoy-entreno"
        className={styles.hero}
        style={
          { "--disc": disciplineColor(hero.discipline) } as React.CSSProperties
        }
      >
        <div className={styles.heroInner}>
          <div className={styles.heroTop}>
            <SportTile discipline={hero.discipline} />
            <span className={styles.heroWhen}>{hero.whenLabel}</span>
            <span className={styles.heroStatus}>
              <Badge tone="neutral">{hero.statusLabel}</Badge>
            </span>
          </div>
          {hero.sinDatosDelReloj && <SinDatosDelReloj conIntervals={view.conIntervals} />}

          <h2 className={styles.heroTitle}>{hero.title}</h2>

          <div className={styles.targets}>
            {/* Un Libre con solo distancia no tiene tiempo: no se pinta «—». */}
            {(hero.durationLabel !== "—" || !hero.distanceLabel) && (
              <span className={styles.target}>
                <span className={styles.targetLabel}>Duración</span>
                <span className={`${styles.targetValue} tabular-nums`}>
                  <Cifra texto={hero.durationLabel} />
                </span>
              </span>
            )}
            {hero.distanceLabel && (
              <span className={styles.target}>
                <span className={styles.targetLabel}>Distancia</span>
                <span className={`${styles.targetValue} tabular-nums`}>
                  <Cifra texto={hero.distanceLabel} />
                </span>
              </span>
            )}
            {/*
              Tercer dato del prototipo: «Zona principal · Z4». Se deja fuera
              por orden expresa. Es DERIVABLE de `structure`, pero no hay ningún
              campo que diga cuál es la zona principal de la sesión, y «la más
              alta» es una convención, no un dato.
            */}
          </div>

          {hero.structure && (
            <div className={styles.profile}>
              <WorkoutProfile structure={hero.structure} height={96} />
            </div>
          )}

          {/* Primero el QUÉ y el CUÁNTO (título y cifras); el texto del
              entrenador, que es el detalle, después. */}
          {hero.description && !hero.bloques && (
            <p className={styles.heroDesc}>{hero.description}</p>
          )}

          {/* FUERZA — sus ejercicios. No pasa por `steps` porque no tiene
              `structure`: ese modelo es de zonas y distancias, y una serie de
              fuerza es series × reps × %1RM. */}
          {hero.strength.length > 0 && (
            <ol className={styles.strength}>
              {hero.strength.map((item) => (
                <li key={item.ord} className={styles.strengthItem}>
                  <span className={`${styles.strengthDose} tabular-nums`}>
                    {formatStrengthDose(item)}
                  </span>
                  <span className={styles.strengthName}>
                    {item.name} · descanso {formatRest(item.rest_s)}
                  </span>
                </li>
              ))}
            </ol>
          )}

          {hero.bloques && (
            <EntrenoPorBloquesVista entreno={hero.bloques} className={styles.bloques} />
          )}

          {hasFeedback && (
            <div className={styles.fbTags}>
              {hero.rpe != null && (
                <span className={`${styles.chip} tabular-nums`}>
                  RPE {hero.rpe}/10
                </span>
              )}
              {hero.feeling && (
                <span className={styles.chip}>
                  <IconoDeSensacion sensacion={hero.feeling} className="size-3.5" />
                  {FEELING_LABEL[hero.feeling]}
                </span>
              )}
              {hero.feedback && (
                <p className={styles.fbNote}>{hero.feedback}</p>
              )}
            </div>
          )}

          <AssignmentActionForm
            action={updateAssignmentStatus}
            className={styles.heroActions}
          >
            <input type="hidden" name="id" value={hero.id} />
            {hero.done ? (
              <button
                type="button"
                className={styles.primary}
                onClick={() =>
                  onFeedback({
                    id: hero.id,
                    title: hero.title,
                    when: hero.whenLabel,
                    rpe: hero.rpe,
                    feeling: hero.feeling,
                    feedback: hero.feedback,
                  })
                }
              >
                <Icon name="hecho" className="size-[17px]" aria-hidden strokeWidth={2.5} />
                Editar cómo fue
              </button>
            ) : (
              <button
                type="submit"
                name="status"
                value="completed"
                className={styles.primary}
              >
                <Icon name="hecho" className="size-[17px]" aria-hidden strokeWidth={2.5} />
                Marcar hecho
              </button>
            )}
            <Link
              href={`/calendario/dia/${hero.iso}`}
              className={styles.secondary}
            >
              Ver
            </Link>
          </AssignmentActionForm>

          {/* Acciones secundarias de estado + la hoja de feedback. El prototipo
              solo dibujaba dos botones; «Saltar» y «Reabrir» existen desde
              antes y quitarlos dejaría al atleta sin forma de corregirse. */}
          <AssignmentActionForm
            action={updateAssignmentStatus}
            className={styles.heroMinor}
          >
            <input type="hidden" name="id" value={hero.id} />
            {!hero.done && (
              <button
                type="button"
                className={styles.minorBtn}
                onClick={() =>
                  onFeedback({
                    id: hero.id,
                    title: hero.title,
                    when: hero.whenLabel,
                    rpe: hero.rpe,
                    feeling: hero.feeling,
                    feedback: hero.feedback,
                  })
                }
              >
                {hasFeedback ? "Editar cómo fue" : "Añadir cómo fue"}
              </button>
            )}
            {hero.status !== "skipped" && (
              <button
                type="submit"
                name="status"
                value="skipped"
                className={styles.minorBtn}
              >
                <SkipForward className="size-3.5" aria-hidden />
                Saltar
              </button>
            )}
            {hero.status !== "planned" && (
              <button
                type="submit"
                name="status"
                value="planned"
                className={styles.minorBtn}
              >
                <RotateCcw className="size-3.5" aria-hidden />
                Reabrir
              </button>
            )}
          </AssignmentActionForm>
        </div>
      </article>
    </div>
  );
}

/* ──────────────────────────────────────────────────────  Día de descanso */

/**
 * El día en foco no tiene entreno. El diseño lo modela como «hero vacío»; aquí
 * se DICE, porque un hueco mudo se lee como pantalla rota. Y se distingue el
 * día de descanso de hoy del día vacío al que has navegado con `?day=`.
 */
function RestDay({ view }: { view: HoyView }) {
  return (
    <div>
      {/* «En foco · …» solo cuando el día en foco NO es hoy, que es cuando
          hace falta decirlo (y ofrecer la vuelta). Siendo hoy, la propia
          tarjeta ya lo dice arriba («Hoy · domingo 25 oct») y el rótulo era
          la misma fecha dos veces seguidas. */}
      {!view.focusIsToday && (
        <div className={styles.focusRow}>
          <span className={styles.focusLabel}>
            En foco · {view.focusLabel}
          </span>
          <Link href="/" scroll={false} className={styles.backToToday}>
            <Icon name="atras" className="size-3.5" aria-hidden />
            Volver a hoy
          </Link>
        </div>
      )}

      <section className={styles.restDay} data-tour="hoy-entreno">
        <span className={styles.heroWhen}>
          <Moon className="size-3.5" aria-hidden />
          {view.focusIsToday ? "Hoy" : view.focusLabel}
        </span>
        <h2 className={styles.restTitle}>
          {view.focusIsToday ? "Descanso" : "Sin entrenos"}
        </h2>
        <p className={styles.restText}>
          {view.focusIsToday
            ? "No tienes nada programado para hoy."
            : "Ese día no tienes nada programado."}
        </p>
      </section>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────  Resto semana */

function RestOfWeek({ items }: { items: ListItem[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="hoy-toda-la-semana">
      <div className={styles.sectionHead}>
        <h2 id="hoy-toda-la-semana" className={styles.sectionTitle}>
          Toda la semana
        </h2>
      </div>
      <div className={styles.list}>
        {items.map((a) => (
          <Link
            key={a.id}
            href={`/calendario/dia/${a.iso}`}
            className={styles.row}
          >
            <SportTile discipline={a.discipline} size={32} />
            <span className={styles.rowMain}>
              <span className={styles.rowTitle}>{a.title}</span>
              <span className={styles.rowMeta}>
                <span className={styles.rowWhen}>{a.whenLabel}</span>
                <Badge tone={COMPLIANCE_TONE[a.complianceKind]}>
                  {COMPLIANCE_LABEL[a.complianceKind]}
                  {a.compliancePct != null
                    ? ` · ${Math.round(a.compliancePct)}%`
                    : ""}
                </Badge>
                {a.needsFeedback && <Badge tone="brand">Sin rellenar</Badge>}
              </span>
            </span>
            <span className={styles.rowSide}>
              <span className={`${styles.rowDur} tabular-nums`}>
                {a.durationLabel}
              </span>
              {a.distanceLabel && (
                <span className={`${styles.rowDist} tabular-nums`}>
                  {a.distanceLabel}
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

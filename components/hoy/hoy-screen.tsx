"use client";

import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Moon, RotateCcw, SkipForward } from "lucide-react";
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
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { EnviarAlReloj } from "@/components/intervals-icu/enviar-al-reloj";
import { updateAssignmentStatus } from "@/app/(app)/actions";
import { disciplineColor } from "@/lib/design/tokens";
import { cn } from "@/lib/utils";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";

import { Accesos } from "./accesos";
import { AjusteCalorBanner } from "./ajuste-calor-banner";
import { esSesionContinua } from "./ajuste-calor";
import { FeedbackSheet, type FeedbackTarget } from "./feedback-sheet";
import { MandarAMiRelojHoy } from "./mandar-a-mi-reloj-hoy";
import { PerfilDeZonas } from "./perfil-de-zonas-vista";
import { opcionesParaMandar } from "./mandar-a-mi-reloj";
import type { HeroView, HoyView } from "./types";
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

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

/**
 * EL PANEL (29-oct-2026, «compárala con TrainingPeaks»): las secciones que se
 * leen debajo de la sesión. Llegan hechas del servidor, cada una en su
 * `<Suspense>` (leen el calendario y el PMC: que tarden no frena la sesión).
 */
export interface PanelDelServidor {
  /** «Esta semana»: hecho de planificado, barras por día y cumplimiento. */
  semana?: React.ReactNode;
  /** «Tu forma»: CTL · ATL · TSB con su tendencia de 7 días. */
  forma?: React.ReactNode;
  /** «Tu próxima carrera». */
  carrera?: React.ReactNode;
}

/**
 * Los accesos que se construyen en el SERVIDOR (necesitan datos que no viajan
 * al cliente) y que `HoyScreen` coloca en su rejilla, en este orden.
 */
export interface AccesosDelServidor {
  /** «Tu lesión»: la tarjeta de la lesión, en su hoja. Primero: es lo que restringe hoy. */
  lesion?: React.ReactNode;
  /** «Dónde entrenar hoy». Solo si la sesión en foco está por hacer. */
  dondeEntrenar?: React.ReactNode;
  /** «Nota de tu entrenador», en su hoja. */
  nota?: React.ReactNode;
  /** «Descargar app», mientras no esté instalada: un enlace al pie, fuera de la rejilla. */
  descargar?: React.ReactNode;
}

export function HoyScreen({
  view,
  accesos = {},
  panel = {},
  dolor = null,
  lesionesDelDolor = [],
}: {
  view: HoyView;
  /** Los accesos de la rejilla que llegan hechos del servidor. */
  accesos?: AccesosDelServidor;
  /** Las secciones del panel, hechas en el servidor. */
  panel?: PanelDelServidor;
  /**
   * Con una lesión abierta, la hoja pide el «Dolor 0-10»: el ya apuntado por
   * sesión. `null` = sin lesión (o sin la migración): la hoja no lo pide.
   */
  dolor?: Readonly<Record<string, number>> | null;
  /** Con más de una lesión abierta, entre cuáles elige a cuál va el dolor. */
  lesionesDelDolor?: readonly LesionParaElDolor[];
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
   * LA MITAD QUE MANDA. La tira de siete días —que es el selector—, el entreno
   * del día, los accesos que NO son contenido del panel (la lesión, el reloj,
   * dónde entrenar, la nota) y «Esta semana». El 28-oct «Hoy» era solo botones
   * para caber sin bajar; el 29-oct el atleta pidió lo contrario en contenido
   * («súper pobre, compárala con TrainingPeaks»): ahora es su PANEL y se baja.
   * Lo que antes eran los accesos «Tu semana» y «Carga» está a la vista.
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

      {/* Ajuste de ritmo por calor — solo carrera, solo HOY (la ubicación y el
          WBGT son de "ahora mismo", no tienen sentido para un `?day=` que no
          sea hoy) y solo si queda por hacer. Se queda EN LÍNEA y no como
          acceso: sale solo los días de calor y cambia el ritmo de la sesión
          de hoy. `paceTargetSKm` ya viene `null` si la disciplina no es
          carrera o si la sesión no tiene distancia planificada. El propio
          `AjusteCalorBanner` pide el permiso de ubicación y no pinta nada si
          no lo hay, si el día está fresco, o si algo falla. */}
      {view.hero &&
        !view.hero.done &&
        view.focusIsToday &&
        view.hero.discipline === "carrera" && (
          <AjusteCalorBanner
            ritmoObjetivoSKm={view.hero.paceTargetSKm}
            esContinua={esSesionContinua(view.hero.structure)}
          />
        )}

      <Accesos>
        {/* La lesión primero y a todo el ancho: es lo que no puede hacer hoy. */}
        {accesos.lesion}
        {/* UN «Mandar a mi reloj»: abre una hoja con el día en foco y lo que
            queda de semana (ver mandar-a-mi-reloj.ts). */}
        <MandarAMiRelojHoy opciones={paraMandar} />
        {/* Primero QUÉ toca, después DÓNDE; y solo si está por hacer. Llega
            hecho del servidor: decidir si ofrecer tramos necesita las zonas. */}
        {view.hero && !view.hero.done && accesos.dondeEntrenar}
        {accesos.nota}
      </Accesos>

      {panel.semana}
    </div>
  );

  /**
   * LA MITAD QUE ACOMPAÑA: tu forma y tu próxima carrera. En escritorio, la
   * columna de la derecha; por debajo de 1024, `<MainAside>` la pone debajo,
   * y «Descargar app» cierra la pantalla.
   */
  const acompanante = (
    <div className={styles.col}>
      {panel.forma}
      {panel.carrera}
      {accesos.descargar}
    </div>
  );

  return (
    <>
      {/* Dos columnas en escritorio (2fr la sesión y la semana, 1fr la forma y
          la carrera); una en móvil, en ese orden. */}
      <MainAside className={styles.split} aside={acompanante}>
        {principal}
      </MainAside>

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
        // La duración ya no se dibuja (el handoff pone un punto por
        // disciplina), pero se sigue DICIENDO: en el nombre accesible y en el
        // `title`, junto al evento si lo hay.
        const detalle = [d.durationLabel && `${d.durationLabel} h de entreno`, d.eventLabel]
          .filter(Boolean)
          .join(" · ");
        return (
          <Link
            key={d.iso}
            href={href}
            scroll={false}
            aria-current={d.isFocused ? "date" : undefined}
            aria-label={`${d.weekday} ${d.day}${d.isToday ? ", hoy" : ""}${detalle ? `, ${detalle}` : ", sin sesión"}`}
            title={detalle || undefined}
            className={cn(
              styles.day,
              d.isToday ? styles.dayToday : d.isFocused && styles.dayOn,
            )}
            ref={isActive ? activeRef : undefined}
          >
            <span className={styles.dayWd}>{d.weekday}</span>
            <span className={cn(styles.dayNum, d.eventLabel && styles.dayEvent)}>{d.day}</span>
            <span className={styles.dayDots} aria-hidden>
              {d.dots.map((color) => (
                <span key={color} className={styles.dayDot} style={{ background: color }} />
              ))}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ────────────────────────────────────────────────────────────────  Hero */

/** ¿Dicen lo mismo? Sin mayúsculas, tildes ni espacios de más. */
function mismoTexto(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
  return !!a && !!b && n(a) === n(b);
}

/** El tono del estado de la tarjeta («Pendiente», «Hecho», «Omitido»). */
const STATUS_TONE: Record<HeroView["status"], "default" | "success" | "warning"> = {
  planned: "default",
  completed: "success",
  skipped: "warning",
};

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
  const hoyIso = view.days.find((d) => d.isToday)?.iso ?? null;
  // Una sesión sin título propio se titula como su disciplina («Natación»):
  // entonces el rótulo de arriba diría lo mismo que el título, y se queda solo
  // el icono en su color.
  const tituloEsLaDisciplina = mismoTexto(hero.title, hero.disciplineLabel);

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
            <span className={styles.heroDisc}>
              {hero.discipline ? (
                <SportIcon discipline={hero.discipline} size={18} />
              ) : (
                <Icon name={hero.strength.length > 0 ? "fuerza" : "hoy"} size={18} />
              )}
              {!tituloEsLaDisciplina && hero.disciplineLabel}
            </span>
            <span className={styles.heroStatus}>
              <Badge tone={STATUS_TONE[hero.status]}>{hero.statusLabel}</Badge>
            </span>
          </div>
          {hero.sinDatosDelReloj && <SinDatosDelReloj conIntervals={view.conIntervals} />}

          {/* Con su tipo en la misma línea: «Carrera · Series» (`lib/workouts/tipo-de-entreno.ts`). */}
          <h2 className={styles.heroTitle}>{tituloConTipo(hero.title, hero.tipo)}</h2>
          {hero.metaLabel && <p className={styles.heroMeta}>{hero.metaLabel}</p>}

          {/* El perfil de zonas sale de la MISMA estructura que el resto de
              pantallas (`flattenStructure`); ver `perfil-de-zonas.ts`. */}
          <PerfilDeZonas structure={hero.structure} />

          {/* Primero el QUÉ y el CUÁNTO (título y cifras); el texto del
              entrenador, recortado a dos líneas. Los bloques y los ejercicios
              de fuerza enteros ya NO se pintan aquí desde el 28-oct: hacían la
              tarjeta tan alta que la primera pantalla no cabía sin bajar, y
              viven en «Ver la sesión» (el día, con todo). La fuerza dice
              cuántos ejercicios son en la meta. */}
          {hero.description && <p className={styles.heroDesc}>{hero.description}</p>}

          {hasFeedback && (
            <div className={styles.fbTags}>
              {hero.rpe != null && (
                <span className={`${styles.chip}`}>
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
            {/* El principal del handoff, uno por pantalla: ver la sesión entera
                (el día, con sus bloques, su actividad y su hilo). */}
            <Link href={`/calendario/dia/${hero.iso}`} className={styles.primary}>
              Ver la sesión
            </Link>
            {hero.done ? (
              <button
                type="button"
                className={styles.secondary}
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
                <Icon name="hecho" className="size-[17px]" aria-hidden strokeWidth={2.25} />
                Editar cómo fue
              </button>
            ) : (
              <button type="submit" name="status" value="completed" className={styles.secondary}>
                <Icon name="hecho" className="size-[17px]" aria-hidden strokeWidth={2.25} />
                Marcar hecho
              </button>
            )}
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
            {/* Dentro de la sesión, como en la tarjeta del día (29-oct): solo
                lo pendiente de hoy en adelante; lo pasado no va al reloj. */}
            {!hero.done && hero.status !== "skipped" && hoyIso && hero.iso >= hoyIso && (
              <EnviarAlReloj className={styles.relojEnLaSesion} desde={hero.iso} ariaLabel={`Enviar «${hero.title}» al reloj`} />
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
        <span className={styles.restWhen}>
          <Moon className="size-[18px]" aria-hidden />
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

"use client";

import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import { IconoDeSensacion } from "@/components/hoy/icono-de-sensacion";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Moon, PencilLine, RotateCcw, SkipForward } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { toast } from "sonner";

import { Sheet } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button-clases";
import { MainAside } from "@/components/layout/layouts";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";
import {
  CambioDeContenido,
  Compartido,
  DIA_ANTERIOR,
  DIA_SIGUIENTE,
  IR_AL_DETALLE,
} from "@/components/layout/transiciones";
import { useDeslizarParaCambiar } from "@/components/ui/use-deslizar-para-cambiar";
import { SportIcon } from "@/components/icons/sport";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { DescargarParaMiReloj } from "@/components/descargar-al-reloj/descargar-para-mi-reloj";
import { formatosParaElReloj } from "@/lib/descargar-al-reloj/disponible";
import {
  BotonDeEstado,
  BotonMarcarHecho,
  RelevoDeEstado,
  useEstadoDeLaSesion,
} from "@/components/agenda/estado-de-la-sesion";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { updateAssignmentStatus } from "@/app/(app)/actions";
import { disciplineColor } from "@/lib/design/tokens";
import { cn } from "@/lib/utils";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";

import { TiraDeDias, type DiaDeLaTira } from "@/components/calendario/tira-de-dias";
import { INICIALES } from "@/components/calendario/labels";

import { AccesoEnlace, Accesos, CLASE_ACCESO, ContenidoDeAcceso } from "./accesos";
import { useCelebracion } from "./celebracion";
import { AjusteCalorBanner } from "./ajuste-calor-banner";
import { esSesionContinua } from "./ajuste-calor";
import { FeedbackSheet, type FeedbackTarget } from "./feedback-sheet";
import { PreguntaDeDolor } from "@/components/lesiones/pregunta-de-dolor";
import { MandarAMiRelojHoy } from "./mandar-a-mi-reloj-hoy";
import {
  PrevisualizacionDeSesion,
  PrevisualizacionDeTransicion,
} from "@/components/previsualizacion/previsualizacion";
import { BotonDondeHacerlo } from "@/components/donde-hacerlo/donde-hacerlo";
import { opcionesParaMandar } from "./mandar-a-mi-reloj";
import type { HeroView, HoyView } from "./types";
import styles from "./hoy.module.css";

/**
 * Pantalla «Hoy» — promovida desde `app/preview-diseno/full/full-app.tsx`.
 *
 * Diferencias con el banco de pruebas, todas por la misma razón (esto ya no es
 * una maqueta, es la app):
 *
 *  · **No monta el `AppShell`.** La cabecera y la barra de pestañas las pone
 *    `app/(app)/layout.tsx`, y los avisos, el `<Avisos>` de sonner del layout
 *    raíz. Aquí solo va el cuerpo.
 *  · **La tira de días son enlaces `?day=`,** no estado de React. Ese filtro ya
 *    existía en la pantalla anterior: es navegable, compartible y funciona sin
 *    JS. El botón con `useState` del prototipo perdía las tres cosas.
 *  · **Los botones de estado son formularios nativos** contra
 *    `updateAssignmentStatus`, la misma action que ya usaba la agenda.
 *    «Marcar hecho» es optimista y con «Deshacer»
 *    (`components/agenda/estado-de-la-sesion.tsx`); siendo hoy y pendiente,
 *    es el principal («Hecho según el plan», `lib/athlete/marcar-hecho.ts`).
 *
 * Este fichero PINTA. Todo número viene ya masticado por `view-model.ts`, que
 * a su vez solo llama a funciones que ya existían en `lib/athlete/*`.
 */

/**
 * El tipo de transición de ir de un día de la tira a otro: hacia delante o
 * hacia atrás en la semana (`<CambioDeContenido>` mueve la sesión en esa
 * dirección). Al mismo día, ninguno.
 */
function tiposHacia(desde: string, hasta: string): string[] | undefined {
  if (hasta > desde) return DIA_SIGUIENTE;
  if (hasta < desde) return DIA_ANTERIOR;
  return undefined;
}

/** El día de hoy (siempre está en la tira: es la semana en curso). */
function hoyDe(view: HoyView): string {
  return view.days.find((d) => d.isToday)?.iso ?? view.focusIso;
}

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
  /** «Sin carrera apuntada · Añadir»: en la columna principal, bajo la semana. */
  sinCarrera?: React.ReactNode;
  /** «Próximos días»: el tiempo de hoy y los seis siguientes (`components/meteo/proximos-dias.tsx`). */
  proximos?: React.ReactNode;
  /** La nota de tu entrenador, a la vista (`nota-del-entrenador.tsx`). */
  nota?: React.ReactNode;
  /**
   * EL HUECO DEL GRUPO (Amanecer): la insignia recién ganada
   * (`insignia-reciente.tsx`) y «Tu grupo» (`grupo-en-hoy.tsx`: lo último de
   * los compañeros y la meta común). Los rellena `app/(app)/page.tsx` con
   * `leerElGrupoEnHoy`; sin grupo o sin consentimiento, no se pinta nada.
   */
  insignia?: React.ReactNode;
  grupo?: React.ReactNode;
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
  /** «Descargar app», mientras no esté instalada: un enlace al pie, fuera de la rejilla. */
  descargar?: React.ReactNode;
}

export function HoyScreen({
  view,
  nombre = null,
  accesos = {},
  panel = {},
  dolor = null,
  lesionesDelDolor = [],
  tiempo = null,
  relojAutomatico = false,
}: {
  view: HoyView;
  /**
   * El interruptor del reloj automático (`lib/intervals-icu/reloj-automatico.ts`).
   * Apagado (hoy, todos): ni «Mandar al reloj» ni su hoja; en su sitio,
   * «Descargar para mi reloj» de la sesión en foco.
   */
  relojAutomatico?: boolean;
  /** Su nombre de pila, para el sello de «hecho» («¡Bien, Carla!»). */
  nombre?: string | null;
  /**
   * El tiempo del día en foco (`components/meteo/tiempo-de-la-sesion.tsx`),
   * hecho en el servidor: la clave de Open-Meteo no sale de allí. `null` o
   * nada cuando el día no tiene nada al aire libre.
   */
  tiempo?: React.ReactNode;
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

  /**
   * EL DÍA ELEGIDO, antes de que conteste el servidor. Cambiar de día es una
   * navegación (`?day=`) y la sesión nueva tarda lo que tarde la red; la
   * pastilla de la tira se mueve AL TOCAR (o al deslizar). Se apunta contra
   * qué día en foco se eligió: cuando el servidor trae otro, manda el suyo.
   */
  const router = useRouter();
  const [pulsado, setPulsado] = useState<{ desde: string; iso: string } | null>(null);
  const elegido = pulsado && pulsado.desde === view.focusIso ? pulsado.iso : view.focusIso;
  const elegir = (iso: string) => setPulsado({ desde: view.focusIso, iso });

  /**
   * EL GESTO: deslizar la sesión a la izquierda lleva al día siguiente y a la
   * derecha al anterior (`components/ui/use-deslizar-para-cambiar.ts`). Sin
   * salir de la semana de la tira, que es la única que pinta «Hoy» (un
   * `?day=` de fuera se ignora en el servidor). No es la única forma: la tira
   * sigue ahí, con teclado y sin JS.
   */
  const i = view.days.findIndex((d) => d.iso === elegido);
  const diaSiguiente = i >= 0 ? view.days[i + 1] : undefined;
  const diaAnterior = i > 0 ? view.days[i - 1] : undefined;
  const irAlDia = (iso: string) => {
    elegir(iso);
    router.push(`/?day=${iso}`, { scroll: false, transitionTypes: tiposHacia(view.focusIso, iso) });
  };
  const gesto = useDeslizarParaCambiar({
    alSiguiente: diaSiguiente ? () => irAlDia(diaSiguiente.iso) : null,
    alAnterior: diaAnterior ? () => irAlDia(diaAnterior.iso) : null,
  });

  const close = useCallback(() => setSheetFor(null), []);
  const saved = useCallback(() => {
    setSheetFor(null);
    toast.success("Enviado a tu entrenador");
  }, []);

  /**
   * LA MITAD QUE MANDA. La tira de siete días —que es el selector—, el entreno
   * del día, los accesos que NO son contenido del panel (la lesión, el reloj,
   * dónde entrenar), «Esta semana» con su anillo y la nota del entrenador (el
   * orden del boceto de Amanecer: sesión, semana, entrenador, grupo). El 28-oct «Hoy» era solo botones
   * para caber sin bajar; el 29-oct el atleta pidió lo contrario en contenido
   * («súper pobre, compárala con TrainingPeaks»): ahora es su PANEL y se baja.
   * Lo que antes eran los accesos «Tu semana» y «Carga» está a la vista.
   */
  const principal = (
    <EntradaEscalonada className={styles.col}>
      <DayStrip view={view} elegido={elegido} onElegir={elegir} />

      {/* Por día: al cambiar de día, la sesión vieja se va y la nueva llega
          con un fundido cruzado y un paso corto en la dirección del cambio
          (`<CambioDeContenido>`, tipos `DIA_*`). El bloque es el que se
          desliza con el dedo. */}
      <CambioDeContenido clave={view.focusIso} nombre="dia-en-foco">
        <div {...gesto}>
          {view.hero ? (
            // `key` por sesión: su estado optimista (y el check recién dibujado)
            // es de ESA sesión; si al marcarla el foco pasa a otra, empieza limpio.
            <FocusBlock key={view.hero.id} view={view} hero={view.hero} nombre={nombre} onFeedback={setSheetFor} relojAutomatico={relojAutomatico} />
          ) : (
            <RestDay view={view} />
          )}
        </div>
      </CambioDeContenido>

      {/* Ajuste de ritmo por calor — solo carrera, solo HOY (la ubicación y el
          WBGT son de "ahora mismo", no tienen sentido para un `?day=` que no
          sea hoy) y solo si queda por hacer. Se queda EN LÍNEA y no como
          acceso: sale solo los días de calor y cambia el ritmo de la sesión
          de hoy. `paceTargetSKm` ya viene `null` si la disciplina no es
          carrera o si la sesión no tiene distancia planificada. El sitio es
          el mismo del tiempo de «Hoy» (nunca pide el permiso de ubicación);
          no pinta nada sin sitio, si el día está fresco o si algo falla. */}
      {view.hero &&
        !view.hero.done &&
        view.focusIsToday &&
        view.hero.discipline === "carrera" && (
          <AjusteCalorBanner
            ritmoObjetivoSKm={view.hero.paceTargetSKm}
            esContinua={esSesionContinua(view.hero.structure)}
          />
        )}

      {/* El tiempo del día en foco: justo debajo de la sesión, porque decide a
          qué hora sale. */}
      {tiempo}

      <Accesos>
        {/* La lesión primero y a todo el ancho: es lo que no puede hacer hoy. */}
        {accesos.lesion}
        {/* «Me duele algo» A UN TOQUE (QA 9-nov, Juan): con una lesión abierta y
            una sesión, abre la MISMA hoja de «cómo te ha ido» con su campo de
            Dolor; si no, el chat con tu entrenador con el campo ya empezado.
            Nada nuevo: son la hoja y el chat que ya hay. */}
        {dolor !== null && view.hero ? (
          <button
            type="button"
            className={cn(CLASE_ACCESO)}
            onClick={() =>
              setSheetFor({
                id: view.hero!.id,
                title: view.hero!.title,
                when: view.hero!.whenLabel,
                rpe: view.hero!.rpe,
                feeling: view.hero!.feeling,
                feedback: view.hero!.feedback,
              })
            }
            aria-haspopup="dialog"
          >
            <ContenidoDeAcceso icono={<Icon name="coach" size={20} />} etiqueta="Me duele algo" detalle="Apunta tu dolor" />
          </button>
        ) : (
          <AccesoEnlace
            href="/coach?me-duele=1"
            icono={<Icon name="coach" size={20} />}
            etiqueta="Me duele algo"
            detalle="Avisa a tu entrenador"
          />
        )}
        {/* UN «Mandar a mi reloj»: abre una hoja con el día en foco y lo que
            queda de semana (ver mandar-a-mi-reloj.ts). */}
        {relojAutomatico ? (
          <MandarAMiRelojHoy opciones={paraMandar} />
        ) : view.hero && view.hero.status === "planned" ? (
          // Sin reloj automático, el mismo sitio (y el mismo paso del
          // tutorial) para lo que sí funciona: el fichero de la sesión.
          <DescargarParaMiReloj
            id={view.hero.id}
            titulo={view.hero.title}
            disponibilidad={formatosParaElReloj(view.hero.sesion)}
            conMotivo={false}
            disparador={(p) => (
              <button type="button" className={CLASE_ACCESO} data-tour="hoy-reloj" {...p}>
                <ContenidoDeAcceso
                  icono={<Download />}
                  etiqueta="Descargar para mi reloj"
                  // El .ZWO solo para la bici (`formatosParaElReloj`).
                  detalle={view.hero!.sesion.discipline_code === "ciclismo" ? ".FIT o .ZWO, con tus zonas" : "En .FIT, con tus zonas"}
                />
              </button>
            )}
          />
        ) : null}
        {/* Primero QUÉ toca, después DÓNDE; y solo si está por hacer. Llega
            hecho del servidor: decidir si ofrecer tramos necesita las zonas. */}
        {view.hero && !view.hero.done && accesos.dondeEntrenar}
      </Accesos>

      {panel.semana}
      {panel.sinCarrera}
      {panel.insignia}
      {panel.nota}
      {panel.grupo}
      {panel.proximos}
    </EntradaEscalonada>
  );

  /**
   * LA MITAD QUE ACOMPAÑA: tu forma y tu próxima carrera. En escritorio, la
   * columna de la derecha; por debajo de 1024, `<MainAside>` la pone debajo,
   * y «Descargar app» cierra la pantalla.
   */
  const acompanante = (
    <EntradaEscalonada className={styles.col}>
      {panel.forma}
      {panel.carrera}
      {accesos.descargar}
    </EntradaEscalonada>
  );

  return (
    // Con lesión abierta, «Marcar hecho» pregunta el dolor (12-nov).
    <PreguntaDeDolor lesiones={dolor !== null ? lesionesDelDolor : []} yaApuntado={dolor}>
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
    </PreguntaDeDolor>
  );
}

/* ──────────────────────────────────────────────────────────  Tira de días */

/**
 * La tira de la semana (`<TiraDeDias>`, la misma del Calendario) con lo que es
 * de «Hoy»: cada día lo pone en foco (`?day=`, sin subir la página y con la
 * transición hacia su lado) y se marca al tocar, sin esperar al servidor
 * (`elegido`). Un segundo toque sobre el día ya en foco quita el filtro.
 */
function DayStrip({
  view,
  elegido,
  onElegir,
}: {
  view: HoyView;
  /** El día en foco, o el recién tocado mientras contesta el servidor. */
  elegido: string;
  onElegir: (iso: string) => void;
}) {
  const hoy = hoyDe(view);
  const dias: DiaDeLaTira[] = view.days.map((d, i) => {
    const destino = d.isFocused ? hoy : d.iso;
    // La duración no se dibuja (un punto por disciplina), pero se sigue
    // DICIENDO: en el nombre accesible y en el `title`, junto al evento.
    const detalle = [d.durationLabel && `${d.durationLabel} h de entreno`, d.eventLabel]
      .filter(Boolean)
      .join(" · ");
    return {
      iso: d.iso,
      inicial: INICIALES[i],
      numero: d.day,
      hoy: d.isToday,
      colores: d.dots,
      evento: Boolean(d.eventLabel),
      etiqueta: `${d.weekday} ${d.day}${d.isToday ? ", hoy" : ""}${detalle ? `, ${detalle}` : ", sin sesión"}`,
      title: detalle || undefined,
      href: d.isFocused ? "/" : `/?day=${d.iso}`,
      scroll: false,
      transitionTypes: tiposHacia(view.focusIso, destino),
      onNavigate: () => onElegir(destino),
      actual: d.isFocused,
    };
  });
  return <TiraDeDias dias={dias} elegido={elegido} />;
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
  nombre,
  onFeedback,
  relojAutomatico,
}: {
  view: HoyView;
  hero: HeroView;
  nombre: string | null;
  onFeedback: (t: FeedbackTarget) => void;
  relojAutomatico: boolean;
}) {
  const hasFeedback =
    hero.rpe != null || hero.feeling != null || !!hero.feedback;
  // Una sesión sin título propio se titula como su disciplina («Natación»):
  // entonces el rótulo de arriba diría lo mismo que el título, y se queda solo
  // el icono en su color.
  const tituloEsLaDisciplina = mismoTexto(hero.title, hero.disciplineLabel);
  // «Marcar hecho» optimista: lo leen el botón y el chip. Siendo hoy y
  // pendiente es el principal (aquí «fija» cuenta como principal: la tarjeta
  // de «Hoy» es corta y el botón ya está a mano).
  const sesion = useEstadoDeLaSesion({
    id: hero.id,
    status: hero.status,
    esHoy: view.focusIsToday,
    pendientesDelDia: view.pendientesDelFoco,
  });
  const hechoPrincipal = sesion.presentacion !== "normal";

  // LA CELEBRACIÓN (sello y confeti): una por cada «hecho» que confirma el servidor.
  const fiesta = useCelebracion(sesion.recien, nombre);

  const abrirFeedback = () =>
    onFeedback({
      id: hero.id,
      title: hero.title,
      when: hero.whenLabel,
      rpe: hero.rpe,
      feeling: hero.feeling,
      feedback: hero.feedback,
    });

  return (
    <div>
      {/* «En foco · …» solo cuando el día en foco NO es hoy, que es cuando
          hace falta decirlo (y ofrecer la vuelta). */}
      {!view.focusIsToday && <EnFoco view={view} />}

      {/* La misma sesión que la tarjeta de su día (`assignment-card.tsx`): al
          abrir «Ver la sesión», viaja hasta allí si el día ya está pintado. */}
      <Compartido nombre={`sesion-${hero.id}`}>
        <article
          data-tour="hoy-entreno"
          className={cn("vidrio", styles.hero)}
          style={
            { "--disc": disciplineColor(hero.discipline) } as React.CSSProperties
          }
        >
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
              <RelevoDeEstado
                sesion={sesion}
                servidor={<Badge tone={STATUS_TONE[hero.status]}>{hero.statusLabel}</Badge>}
                hecho={<Badge tone={STATUS_TONE.completed}>Hecho</Badge>}
                pendiente={<Badge tone={STATUS_TONE.planned}>Pendiente</Badge>}
              />
            </span>
          </div>
          {hero.sinDatosDelReloj && <SinDatosDelReloj conIntervals={view.conIntervals} />}

          {/* Con su tipo en la misma línea: «Carrera · Series» (`lib/workouts/tipo-de-entreno.ts`). */}
          <h2 className={styles.heroTitle}>{tituloConTipo(hero.title, hero.tipo)}</h2>

          {/* En grande, las MISMAS cifras que el detalle del día
              (`lib/workouts/cifras-de-la-sesion.ts`): «60 min · 11,2 km · 74
              TSS»; hecha, lo hecho. Lo que no tiene dato no sale. */}
          {hero.cifras.length > 0 && (
            <p className={styles.cifras}>
              {hero.cifras.map((c) => (
                <span key={c.etiqueta + c.unidad} className={styles.cifra} title={c.etiqueta}>
                  <b>
                    {c.segunPlan ? "≈" : null}
                    {c.valor}
                  </b>{" "}
                  {c.unidad}
                </span>
              ))}
            </p>
          )}
          {/* De dónde salen las cifras de lo hecho (QA 9-nov): el reloj, o el
              reloj sin cifras; marcada sin actividad, «Sin datos del reloj»
              arriba ya lo dice (`fuenteDeLoHecho`). */}
          {hero.done && hero.fuente && <p className={styles.fuenteDeLoHecho}>{hero.fuente}</p>}

          {/* La previsualización SEGÚN SU DISCIPLINA (`components/previsualizacion/`):
              natación con piscina, metros y largos; bici y carrera con el perfil
              de zonas (la MISMA estructura que el resto de pantallas) y los
              minutos por zona; fuerza con sus ejercicios y «Empezar». Si el día
              encadena bici y carrera, debajo van sus tramos. */}
          <PrevisualizacionDeSesion sesion={hero.sesion} />
          <BotonDondeHacerlo sesion={hero.sesion} />
          <PrevisualizacionDeTransicion sesiones={view.sesionesDelFoco} />

          {/* El texto del entrenador, recortado a dos líneas: los bloques y
              los ejercicios enteros viven en «Ver la sesión». */}
          {hero.description && <p className={styles.heroDesc}>{hero.description}</p>}

          {hasFeedback && (
            <div className={styles.fbTags}>
              {hero.rpe != null && <span className={styles.chip}>RPE {hero.rpe}/10</span>}
              {hero.feeling && (
                <span className={styles.chip}>
                  <IconoDeSensacion sensacion={hero.feeling} className="size-3.5" />
                  {FEELING_LABEL[hero.feeling]}
                </span>
              )}
              {hero.feedback && <p className={styles.fbNote}>{hero.feedback}</p>}
            </div>
          )}

          <div className={styles.heroActions} data-principal={hechoPrincipal || undefined}>
            {/* Hoy y pendiente, EL gesto es marcarla: en oro, grande y
                primero; «Ver la sesión» baja a secundario. */}
            {hechoPrincipal && (
              <BotonMarcarHecho
                sesion={sesion}
                className={buttonClassName({ variant: "oro", size: "grande" })}
                iconoClassName="size-5"
              />
            )}
            {/* Los dos de la fila son la píldora `grande` (guía §6, QA 9-nov
                A-04): con «Hecho» en oro, «Ver la sesión» es su `outline`; sin
                él, «Ver la sesión» es el principal (Noche, `brand`) y su vecino
                el `outline`. Misma altura y, de 640 arriba, mismo ancho. */}
            <Link
              href={`/calendario/dia/${hero.iso}`}
              transitionTypes={IR_AL_DETALLE}
              // El día ENTERO precargado (transiciones, 23-dic-2026): es el
              // único enlace de detalle de la pantalla y el más tocado. Con el
              // día ya en caché, el destino se pinta en el mismo commit que la
              // navegación y la tarjeta viaja a su sitio (`<Compartido>`
              // `sesion-<id>`); con el prefetch de siempre salía antes su
              // esqueleto y la pareja no se formaba.
              prefetch
              className={buttonClassName({ variant: hechoPrincipal ? "outline" : "brand", size: "grande" })}
            >
              Ver la sesión
            </Link>
            {!hechoPrincipal &&
              (sesion.conBoton ? (
                <BotonMarcarHecho
                  sesion={sesion}
                  className={buttonClassName({ variant: "outline", size: "grande" })}
                  iconoClassName="size-5"
                />
              ) : (
                <button
                  type="button"
                  className={buttonClassName({ variant: "outline", size: "grande" })}
                  onClick={abrirFeedback}
                >
                  <Icon name="hecho" className="size-5" aria-hidden strokeWidth={2.25} />
                  Editar cómo fue
                </button>
              ))}
          </div>

          {/* Acciones secundarias de estado + la hoja de feedback. «Saltar» y
              «Reabrir» existen desde antes y quitarlos dejaría al atleta sin
              forma de corregirse. */}
          <AssignmentActionForm
            action={updateAssignmentStatus}
            className={styles.heroMinor}
          >
            <input type="hidden" name="id" value={hero.id} />
            {!hero.done && (
              <button type="button" className={`pulsable ${styles.minorBtn}`} onClick={abrirFeedback}>
                <PencilLine className="size-5" aria-hidden />
                {hasFeedback ? "Editar cómo fue" : "Añadir cómo fue"}
              </button>
            )}
            {hero.status !== "skipped" && (
              <BotonDeEstado
                valor="skipped"
                icono={<SkipForward className="size-5" aria-hidden />}
                iconoClassName="size-5"
                className={styles.minorBtn}
              >
                Saltar
              </BotonDeEstado>
            )}
            {hero.status !== "planned" && (
              <BotonDeEstado
                valor="planned"
                icono={<RotateCcw className="size-5" aria-hidden />}
                iconoClassName="size-5"
                className={styles.minorBtn}
              >
                Reabrir
              </BotonDeEstado>
            )}
            {/* «Enviar al reloj» ya no va aquí: «Mandar a mi reloj» (arriba, en los
                accesos) hace lo mismo para hoy y la semana — UN sitio (QA 9-nov). */}
            {/* El fichero de ESTA sesión para importarlo a mano (.FIT/.ZWO), con
                la forma de los menores de la fila: `components/descargar-al-reloj/`. */}
            {/* Sin reloj automático, la descarga ya ocupa el acceso de arriba: una vez. */}
            {relojAutomatico && hero.status === "planned" && (
              <DescargarParaMiReloj
                id={hero.id}
                titulo={hero.title}
                disponibilidad={formatosParaElReloj(hero.sesion)}
                claseDelBoton={styles.minorBtn}
                conMotivo={false}
              />
            )}
          </AssignmentActionForm>

          {fiesta}
        </article>
      </Compartido>
    </div>
  );
}

/** «En foco · jueves 5» y la vuelta a hoy: solo cuando el día en foco no es hoy. */
function EnFoco({ view }: { view: HoyView }) {
  return (
    <div className={styles.focusRow}>
      <span className={styles.focusLabel}>En foco · {view.focusLabel}</span>
      <Link
        href="/"
        scroll={false}
        transitionTypes={tiposHacia(view.focusIso, hoyDe(view))}
        className={`pulsable vidrio-pastilla ${styles.backToToday}`}
      >
        <Icon name="atras" className="size-3.5" aria-hidden />
        Volver a hoy
      </Link>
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
      {!view.focusIsToday && <EnFoco view={view} />}

      <section className={cn("vidrio", styles.restDay)} data-tour="hoy-entreno">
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

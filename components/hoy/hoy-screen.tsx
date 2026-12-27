"use client";

import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import { useCallback, useId, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Moon, PencilLine, Play, RotateCcw, SkipForward, Upload } from "lucide-react";
import { toast } from "sonner";

import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { buttonClassName } from "@/components/ui/button-clases";
import { CambioDeContenido, Compartido, IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { SportIcon } from "@/components/icons/sport";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { DescargarParaMiReloj } from "@/components/descargar-al-reloj/descargar-para-mi-reloj";
import { useMandarAMiReloj } from "@/components/intervals-icu/boton-mandar-a-mi-reloj";
import { formatosParaElReloj } from "@/lib/descargar-al-reloj/disponible";
import {
  BotonDeEstado,
  BotonMarcarHecho,
  RelevoDeEstado,
  useEstadoDeLaSesion,
} from "@/components/agenda/estado-de-la-sesion";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { updateAssignmentStatus } from "@/app/(app)/actions";
import { disciplineColor, zoneColor } from "@/lib/design/tokens";
import { cn } from "@/lib/utils";
import { tituloConTipo } from "@/lib/workouts/tipo-de-entreno";
import { hrefDeLaSesionSinHacer, noConstaQueLaHiciera } from "@/lib/actividades/sin-hacer";
import { hrefDeLaFicha, hrefDeLaFuerzaGuiada } from "@/lib/detalle-sesion/enlace";
import { tramosDeTransicion } from "@/lib/previsualizacion/previsualizacion";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import type { EstadoDeLosDatos } from "@/lib/athlete/resumen-semanal";
import { fechaCorta } from "@/components/forma/forma";
import { PreguntaDeDolor } from "@/components/lesiones/pregunta-de-dolor";

import { Accesos, AccesoEnlace, CLASE_ACCESO, ContenidoDeAcceso } from "./accesos";
import { useCelebracion } from "./celebracion";
import { AjusteCalorBanner } from "./ajuste-calor-banner";
import { esSesionContinua } from "./ajuste-calor";
import { FeedbackSheet, type FeedbackTarget } from "./feedback-sheet";
import { IconoDeSensacion } from "./icono-de-sensacion";
import { MandarAMiRelojHoy } from "./mandar-a-mi-reloj-hoy";
import { opcionesParaMandar } from "./mandar-a-mi-reloj";
import { barrasDelPerfil, type BarraDePerfil } from "./perfil-de-zonas";
import {
  CHIP_DE_DUREZA,
  cifrasDelEncadenado,
  resumenDeLaSerie,
  conMayuscula,
  durezaDeLaSesion,
  horarioDeLaSesion,
  horarioDelEncadenado,
  nombreDelEncadenado,
  type TramoDelEncadenado,
} from "./sesion-de-hoy";
import type { HeroView, HoyView } from "./types";
import s from "./pantalla.module.css";
import perfil from "./hoy.module.css";

/**
 * «TU SESIÓN» EN «HOY» (dirección A · Sesión, 23-dic-2026).
 *
 * Una tarjeta que se lee en dos segundos: el deporte en su cuadrado de color
 * con el horario, la dureza en un chip (el color de su zona), el título, tres
 * cifras y la estructura por zonas; abajo, lo que te dejó escrito tu
 * entrenador y «Ver pasos». Toda la tarjeta lleva al detalle del día con el
 * elemento compartido (`<Compartido>` y `IR_AL_DETALLE`): la misma tarjeta
 * viaja hasta allí.
 *
 * Debajo, los dos gestos del día a 50 de alto: mandarla al reloj (o
 * descargarla, con el reloj automático apagado) y marcarla hecha; y en una
 * fila tranquila «Añadir cómo fue» y «Saltar» (o «Reabrir»). Después, la lista
 * de iOS con lo que acompaña: tu lesión, «Me duele algo» y dónde entrenar.
 *
 * Estados: pendiente, hecha (chip «Hecho» en verde, cifras de lo hecho, cómo
 * fue), omitida, encadenado (una tarjeta, los dos deportes, los dos perfiles
 * con un separador de puntos), descanso, y otro día con `?day=` («Volver a
 * hoy»). Sin plan en la semana lo pinta `hoy-empty.tsx`.
 *
 * Este fichero PINTA: lo que dice cada número sale de `view-model.ts` y de
 * `sesion-de-hoy.ts`.
 */

/** Lo que llega hecho del servidor (necesita datos que no viajan al cliente). */
export interface AccesosDelServidor {
  /** «Tu lesión», en su hoja. Primero: es lo que restringe hoy. */
  lesion?: ReactNode;
  /** «Dónde entrenar hoy». Solo si la sesión en foco está por hacer. */
  dondeEntrenar?: ReactNode;
}

const FEELING_LABEL: Record<string, string> = {
  very_bad: "Muy mal",
  bad: "Mal",
  normal: "Normal",
  good: "Bien",
  very_good: "Muy bien",
};

export function HoyScreen({
  view,
  nombre = null,
  accesos = {},
  sinSesion,
  hecho,
  actividadesSinLeer = false,
  datos = { tipo: "al-dia" },
  dolor = null,
  lesionesDelDolor = [],
  relojAutomatico = false,
}: {
  view: HoyView;
  /** Su nombre de pila, para el sello de «hecho» («¡Bien, Carla!»). */
  nombre?: string | null;
  accesos?: AccesosDelServidor;
  /** Un día sin sesión: lo que hizo por su cuenta (`lo-hecho.tsx`). Sin nada, el descanso. */
  sinSesion?: ReactNode;
  /** Lo hecho ese día además de la sesión: debajo de ella, nunca antes. */
  hecho?: ReactNode;
  /** No se pudieron leer sus actividades: no se puede decir que descansó. */
  actividadesSinLeer?: boolean;
  /** Si pueden faltar actividades (`estadoDeLaForma`), un hoy vacío no se llama «Descanso». */
  datos?: EstadoDeLosDatos;
  /**
   * Con una lesión abierta, la hoja pide el «Dolor 0-10»: el ya apuntado por
   * sesión. `null` = sin lesión: la hoja no lo pide.
   */
  dolor?: Readonly<Record<string, number>> | null;
  lesionesDelDolor?: readonly LesionParaElDolor[];
  /** El interruptor del reloj automático (`lib/intervals-icu/reloj-automatico.ts`). */
  relojAutomatico?: boolean;
}) {
  const [sheetFor, setSheetFor] = useState<FeedbackTarget | null>(null);
  const close = useCallback(() => setSheetFor(null), []);
  const saved = useCallback(() => {
    setSheetFor(null);
    toast.success("Enviado a tu entrenador");
  }, []);

  const hero = view.hero;
  const tramos = tramosDeTransicion(view.sesionesDelFoco);
  const enElEncadenado = new Set(tramos?.map((t) => t.sesion.id) ?? []);
  const encadenado = hero && tramos && enElEncadenado.has(hero.id) ? tramos.map((t) => t.sesion) : null;
  // El resto de sesiones del día, en filas cortas que llevan al día.
  const otras = view.sesionesDelFoco.filter((a) => a.id !== hero?.id && !(encadenado && enElEncadenado.has(a.id)));

  const abrirFeedback = (h: HeroView) =>
    setSheetFor({ id: h.id, title: h.title, when: h.whenLabel, rpe: h.rpe, feeling: h.feeling, feedback: h.feedback });

  return (
    <PreguntaDeDolor lesiones={dolor !== null ? lesionesDelDolor : []} yaApuntado={dolor}>
      {!view.focusIsToday && <EnFoco view={view} />}

      {/* Por día: al cambiar con `?day=`, la sesión vieja se funde en la nueva. */}
      <CambioDeContenido clave={view.focusIso} nombre="dia-en-foco">
        {hero ? (
          // `key` por sesión: su estado optimista es de ESA sesión.
          <BloqueDeSesion
            key={hero.id}
            view={view}
            hero={hero}
            encadenado={encadenado}
            nombre={nombre}
            onFeedback={() => abrirFeedback(hero)}
            relojAutomatico={relojAutomatico}
          />
        ) : (
          (sinSesion ?? <Descanso view={view} sinLeer={actividadesSinLeer} datos={datos} />)
        )}
      </CambioDeContenido>

      {otras.length > 0 && (
        <ul className={cn(s.filas, s.otras)} aria-label="Más sesiones este día">
          {otras.map((a) => (
            <li key={a.id}>
              <OtraSesion sesion={a} />
            </li>
          ))}
        </ul>
      )}

      {hecho}

      {/* Ajuste de ritmo por calor: solo carrera, solo hoy y por hacer. */}
      {hero && !hero.done && view.focusIsToday && hero.discipline === "carrera" && (
        <div className={s.otras}>
          <AjusteCalorBanner ritmoObjetivoSKm={hero.paceTargetSKm} esContinua={esSesionContinua(hero.structure)} />
        </div>
      )}

      <Accesos className={s.otras}>
        {accesos.lesion}
        {/* «Me duele algo» A UN TOQUE (QA 9-nov): con lesión y sesión, la hoja
            de «cómo fue» con su campo de dolor; si no, el chat ya empezado. */}
        {dolor !== null && hero ? (
          <button type="button" className={CLASE_ACCESO} onClick={() => abrirFeedback(hero)} aria-haspopup="dialog">
            <ContenidoDeAcceso icono={<Icon name="coach" size={17} />} etiqueta="Me duele algo" detalle="Apunta tu dolor" />
          </button>
        ) : (
          <AccesoEnlace
            href="/coach?me-duele=1"
            icono={<Icon name="coach" size={17} />}
            etiqueta="Me duele algo"
            detalle="Avisa a tu entrenador"
          />
        )}
        {hero && !hero.done && accesos.dondeEntrenar}
      </Accesos>

      <Sheet open={sheetFor != null} onClose={close} label="Cómo fue el entreno">
        {sheetFor ? (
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

/* ──────────────────────────────────────────────────────────  La sesión */

/** ¿No consta que la hiciera? (`lib/actividades/sin-hacer.ts`): su enlace abre la sesión sin hacer. */
const sinHacer = (a: AthleteAssignment) => noConstaQueLaHiciera({ status: a.status, cumplimiento: a.compliance.kind });

function BloqueDeSesion({
  view,
  hero,
  encadenado,
  nombre,
  onFeedback,
  relojAutomatico,
}: {
  view: HoyView;
  hero: HeroView;
  /** Las sesiones del encadenado, en orden, si la de hoy es parte de uno. */
  encadenado: AthleteAssignment[] | null;
  nombre: string | null;
  onFeedback: () => void;
  relojAutomatico: boolean;
}) {
  const sesion = useEstadoDeLaSesion({
    id: hero.id,
    status: hero.status,
    esHoy: view.focusIsToday,
    pendientesDelDia: view.pendientesDelFoco,
  });
  // LA CELEBRACIÓN (sello y confeti): una por cada «hecho» que confirma el servidor.
  const fiesta = useCelebracion(sesion.recien, nombre);
  const hasFeedback = hero.rpe != null || hero.feeling != null || !!hero.feedback;
  const pendiente = hero.status === "planned";
  const esFuerza = hero.strength.length > 0 && !hero.discipline;

  // La tarjeta entera es un enlace: su nombre es el título y el horario; su
  // descripción, las cifras y el estado (no todo el texto de dentro seguido).
  const idBase = useId();
  const ids: IdsDeLaTarjeta = {
    titulo: `${idBase}-titulo`,
    horario: `${idBase}-horario`,
    cifras: `${idBase}-cifras`,
    estado: `${idBase}-estado`,
  };
  const idDelReloj = `${idBase}-reloj`;
  // El envío al reloj vive aquí para escribir su último resultado bajo los
  // botones (y no en un `title`); la hoja lo sigue anunciando dentro.
  const envio = useMandarAMiReloj();
  const resultadoDelReloj = relojAutomatico && pendiente && !esFuerza ? envio.aviso : null;
  const tramosDeHoy = tramosDe(encadenado);
  const conCifras = (tramosDeHoy && !hero.done ? cifrasDelEncadenado(tramosDeHoy) : hero.cifras).length > 0;

  // El gesto principal: el reloj (o el fichero) mientras esté por hacer; la
  // fuerza, empezarla guiada.
  const principal = !pendiente ? null : esFuerza ? (
    <Link
      href={hrefDeLaFuerzaGuiada(hero.id, { desde: "hoy" })}
      transitionTypes={IR_AL_DETALLE}
      className={buttonClassName({ variant: "oro", size: "grande" })}
    >
      <Play className="size-5" aria-hidden />
      Empezar
    </Link>
  ) : relojAutomatico ? (
    <MandarAMiRelojHoy
      opciones={opcionesParaMandar(view)}
      claseDelBoton={buttonClassName({ variant: "oro", size: "grande" })}
      envio={envio}
      idDelResultado={idDelReloj}
    />
  ) : (
    <DescargarParaMiReloj
      id={hero.id}
      titulo={hero.title}
      disponibilidad={formatosParaElReloj(hero.sesion)}
      conMotivo={false}
      disparador={(p) => (
        <button type="button" className={buttonClassName({ variant: "oro", size: "grande" })} data-tour="hoy-reloj" {...p}>
          <Download className="size-5" aria-hidden />
          Al reloj
        </button>
      )}
    />
  );

  return (
    <div>
      <Compartido nombre={nombreCompartido.sesion(hero.id)}>
        <Link
          // La sesión pulsada y el origen viajan en la dirección: la ficha abre
          // ESTA sesión y su «volver» dice «Hoy» (`lib/detalle-sesion/enlace.ts`).
          // La de un día pasado que no consta que hiciera abre su pantalla; un
          // encadenado no: sus dos tramos se ven juntos en su ficha.
          href={
            !encadenado && sinHacer(hero.sesion)
              ? hrefDeLaSesionSinHacer(hero.iso, hero.id, { desde: "hoy" })
              : hrefDeLaFicha(hero.iso, { sesion: hero.id, desde: "hoy" })
          }
          transitionTypes={IR_AL_DETALLE}
          data-tour="hoy-entreno"
          // El día ENTERO precargado (transiciones, 23-dic): con el destino ya
          // en caché se pinta en el mismo commit que la navegación y la tarjeta
          // viaja a su sitio (`<Compartido>` `sesion-<id>`).
          prefetch
          className={cn(s.tarjeta, s.sesion, s.pulsable)}
          aria-labelledby={`${ids.titulo} ${ids.horario}`}
          aria-describedby={conCifras ? `${ids.cifras} ${ids.estado}` : ids.estado}
        >
          <TarjetaDeSesion view={view} hero={hero} encadenado={encadenado} sesion={sesion} ids={ids} />
        </Link>
      </Compartido>

      {hero.sinDatosDelReloj && (
        <div className={s.otras}>
          <SinDatosDelReloj conIntervals={view.conIntervals} />
        </div>
      )}

      {hasFeedback && (
        <div className={s.notaHecha}>
          {hero.rpe != null && <span className={cn(s.chip, s.chipSuelto)}>RPE {hero.rpe}/10</span>}
          {hero.feeling && (
            <span className={cn(s.chip, s.chipSuelto)}>
              <IconoDeSensacion sensacion={hero.feeling} className="size-3.5" />
              {FEELING_LABEL[hero.feeling]}
            </span>
          )}
        </div>
      )}

      <div className={s.acciones}>
        {principal}
        {sesion.conBoton ? (
          <BotonMarcarHecho
            sesion={sesion}
            className={buttonClassName({ variant: pendiente && principal ? "outline" : "oro", size: "grande" })}
            iconoClassName="size-5"
          />
        ) : (
          <button type="button" className={buttonClassName({ variant: "outline", size: "grande" })} onClick={onFeedback}>
            <PencilLine className="size-5" aria-hidden />
            {hasFeedback ? "Editar cómo fue" : "Añadir cómo fue"}
          </button>
        )}
      </div>
      {resultadoDelReloj ? (
        <p className={s.resultadoDelReloj} id={idDelReloj}>
          {resultadoDelReloj.texto}
        </p>
      ) : null}

      {/* Lo de corregirse: existe desde antes y quitarlo dejaría al atleta sin forma de deshacer. */}
      <AssignmentActionForm action={updateAssignmentStatus} className={s.menores}>
        <input type="hidden" name="id" value={hero.id} />
        {pendiente && (
          <button type="button" className={cn("pulsable", s.menor)} onClick={onFeedback}>
            <PencilLine aria-hidden />
            {hasFeedback ? "Editar cómo fue" : "Añadir cómo fue"}
          </button>
        )}
        {hero.status !== "skipped" && (
          <BotonDeEstado valor="skipped" icono={<SkipForward aria-hidden />} iconoClassName="size-[17px]" className={s.menor}>
            Saltar
          </BotonDeEstado>
        )}
        {hero.status !== "planned" && (
          <BotonDeEstado valor="planned" icono={<RotateCcw aria-hidden />} iconoClassName="size-[17px]" className={s.menor}>
            Reabrir
          </BotonDeEstado>
        )}
        {relojAutomatico && pendiente && !esFuerza && (
          <DescargarParaMiReloj
            id={hero.id}
            titulo={hero.title}
            disponibilidad={formatosParaElReloj(hero.sesion)}
            claseDelBoton={s.menor}
            conMotivo={false}
          />
        )}
      </AssignmentActionForm>

      {fiesta}
    </div>
  );
}

interface IdsDeLaTarjeta {
  titulo: string;
  horario: string;
  cifras: string;
  estado: string;
}

function tramosDe(encadenado: AthleteAssignment[] | null): TramoDelEncadenado[] | null {
  return encadenado
    ? encadenado.map((a) => ({
        disciplina: a.discipline_code!,
        duracionS: a.planned?.duration_s ?? null,
        tss: a.planned_tss,
        hora: a.scheduled_time,
      }))
    : null;
}

function TarjetaDeSesion({
  view,
  hero,
  encadenado,
  sesion,
  ids,
}: {
  view: HoyView;
  hero: HeroView;
  encadenado: AthleteAssignment[] | null;
  sesion: ReturnType<typeof useEstadoDeLaSesion>;
  ids: IdsDeLaTarjeta;
}) {
  const tramos = tramosDe(encadenado);

  const horario = tramos
    ? horarioDelEncadenado(tramos)
    : horarioDeLaSesion(hero.sesion.scheduled_time, hero.sesion.planned?.duration_s ?? null);
  const dureza = hero.done
    ? null
    : durezaDeLaSesion({
        tss: tramos ? tramos.reduce((t, x) => t + (x.tss ?? 0), 0) : hero.sesion.planned_tss,
        duracionS: tramos ? tramos.reduce((t, x) => t + (x.duracionS ?? 0), 0) : (hero.sesion.planned?.duration_s ?? null),
      });

  const rotulo = tramos
    ? "Encadenado"
    : hero.disciplineLabel;
  const cifras = tramos && !hero.done ? cifrasDelEncadenado(tramos) : hero.cifras;
  const titulo = tramos ? nombreDelEncadenado(tramos) : tituloConTipo(hero.title, hero.tipo);

  // Las barras: un perfil, o los del encadenado con su separador.
  const perfiles = (encadenado ?? [hero.sesion]).map((a) => ({
    id: a.id,
    barras: barrasDelPerfil(a.structure),
    peso: a.planned?.duration_s ?? 1,
  }));
  const conBarras = perfiles.some((p) => p.barras.length > 0);
  const zonas = [...new Set(perfiles.flatMap((p) => p.barras.flatMap((b) => (b.zona == null ? [] : [b.zona]))))].sort();

  return (
    <>
      <div className={s.cabezaSesion}>
        {tramos ? (
          <span className={s.deportes} aria-hidden>
            {tramos.map((t, i) => (
              <span key={i} className={s.deporte} style={{ "--c": disciplineColor(t.disciplina) } as CSSProperties}>
                <SportIcon discipline={t.disciplina} size={17} />
              </span>
            ))}
          </span>
        ) : (
          <span
            className={s.deporte}
            style={{ "--c": hero.discipline ? disciplineColor(hero.discipline) : "var(--color-fg-muted)" } as CSSProperties}
            aria-hidden
          >
            {hero.discipline ? (
              <SportIcon discipline={hero.discipline} size={17} />
            ) : (
              <Icon name={hero.strength.length > 0 ? "fuerza" : "hoy"} size={17} />
            )}
          </span>
        )}
        {/* El encadenado ya se nombra en el título («Bici y carrera»): aquí solo
         * su horario, para que la línea quepa en una a 375 px. */}
        <span className={s.rotulo} id={ids.horario}>
          {tramos ? (
            horario ? (
              <>
                <span className="sr-only">{rotulo}, </span>
                {horario}
              </>
            ) : (
              rotulo
            )
          ) : (
            <>
              {rotulo}
              {horario ? <span className={s.horario}> · {horario}</span> : null}
            </>
          )}
        </span>
        <EstadoDeLaTarjeta hero={hero} sesion={sesion} dureza={dureza} id={ids.estado} />
      </div>

      <h3 className={s.tituloSesion} id={ids.titulo}>
        {titulo}
      </h3>

      {cifras.length > 0 && (
        <dl className={s.cifras} id={ids.cifras}>
          {cifras.slice(0, 3).map((c) => (
            <div key={c.etiqueta + c.unidad}>
              <dt>
                <small>{conMayuscula(c.etiqueta)}</small>
              </dt>
              <dd>
                <b>
                  {c.segunPlan ? <span aria-hidden>≈</span> : null}
                  {c.valor}
                  {c.unidad ? <em>{c.unidad}</em> : null}
                  {c.segunPlan ? <span className="sr-only">, según el plan</span> : null}
                </b>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {hero.done && hero.fuente && <p className={s.fuente}>{hero.fuente}</p>}

      {conBarras && (
        <>
          <div
            className={cn(perfil.perfil, s.estructura, encadenado && s.tramos)}
            role="img"
            aria-label={`Estructura por zonas: ${zonas.map((z) => `Z${z}`).join(", ")}`}
          >
            {encadenado ? (
              perfiles.map((p, i) => (
                <TramoDeBarras key={p.id} barras={p.barras} peso={p.peso} conSeparador={i > 0} desde={i * 40} />
              ))
            ) : (
              <Barras barras={perfiles[0].barras} desde={0} />
            )}
          </div>
          {zonas.length > 1 && (
            <p className={s.leyenda} aria-hidden>
              {zonas.map((z) => (
                <span key={z} style={{ "--zc": zoneColor(`Z${z}`) } as CSSProperties}>
                  <i />Z{z}
                </span>
              ))}
            </p>
          )}
        </>
      )}

      <div className={s.pie}>
        {/* La serie principal resumida («4 × 8 min en Z4 · rec. 4 min»); sin
            serie repetida, la lista de pasos tal cual. */}
        <span className={s.pieTexto}>
          {resumenDeLaSerie(hero.structure) || hero.description || (view.focusIsToday ? "La sesión, paso a paso" : view.focusLabel)}
        </span>
        <span className={s.ver} aria-hidden>
          Ver pasos
          <ChevronRight />
        </span>
      </div>
    </>
  );
}

/** El chip de la derecha: la dureza mientras está por hacer; «Hecho» u «Omitido» si no. */
function EstadoDeLaTarjeta({
  hero,
  sesion,
  dureza,
  id,
}: {
  hero: HeroView;
  sesion: ReturnType<typeof useEstadoDeLaSesion>;
  dureza: ReturnType<typeof durezaDeLaSesion>;
  id?: string;
}) {
  const chipDureza = dureza ? (
    <span className={cn(s.chip, s.chipZona)} style={{ "--zc": zoneColor(`Z${CHIP_DE_DUREZA[dureza].zona}`) } as CSSProperties}>
      {CHIP_DE_DUREZA[dureza].texto}
    </span>
  ) : (
    <span className={s.chip}>Pendiente</span>
  );
  const servidor =
    hero.status === "completed" ? (
      <span className={cn(s.chip, s.chipHecho)}>
        <Icon name="hecho" size={13} />
        Hecho
      </span>
    ) : hero.status === "skipped" ? (
      <span className={cn(s.chip, s.chipOmitido)}>Omitido</span>
    ) : (
      chipDureza
    );
  return (
    <span className={s.chipSitio} id={id}>
      <RelevoDeEstado
        sesion={sesion}
        servidor={servidor}
        hecho={
          <span className={cn(s.chip, s.chipHecho)}>
            <Icon name="hecho" size={13} />
            Hecho
          </span>
        }
        pendiente={chipDureza}
      />
    </span>
  );
}

function Barras({ barras, desde }: { barras: BarraDePerfil[]; desde: number }) {
  return (
    <>
      {barras.map((b, i) => (
        <span
          key={i}
          className={perfil.perfilBarra}
          style={{ flexGrow: b.peso, height: `${Math.round(b.alto * 100)}%`, background: b.color, "--k": desde + i } as CSSProperties}
        />
      ))}
    </>
  );
}

function TramoDeBarras({
  barras,
  peso,
  conSeparador,
  desde,
}: {
  barras: BarraDePerfil[];
  peso: number;
  conSeparador: boolean;
  desde: number;
}) {
  return (
    <>
      {conSeparador && <span className={s.separador} aria-hidden />}
      <span className={cn(perfil.perfil, s.estructura, s.tramo)} style={{ "--w": peso } as CSSProperties}>
        <Barras barras={barras} desde={desde} />
      </span>
    </>
  );
}

/* ──────────────────────────────────────────────────  Otras del día */

function OtraSesion({ sesion }: { sesion: AthleteAssignment }) {
  const horario = horarioDeLaSesion(sesion.scheduled_time, sesion.planned?.duration_s ?? null);
  const color = sesion.discipline_code ? disciplineColor(sesion.discipline_code) : undefined;
  return (
    // Igual que la tarjeta grande: la fila abre SU sesión, precargada, y viaja
    // a la cabecera de su ficha (`<Compartido>` `sesion-<id>`).
    <Compartido nombre={nombreCompartido.sesion(sesion.id)}>
    <Link
      href={
        sinHacer(sesion)
          ? hrefDeLaSesionSinHacer(sesion.scheduled_date, sesion.id, { desde: "hoy" })
          : hrefDeLaFicha(sesion.scheduled_date, { sesion: sesion.id, desde: "hoy" })
      }
      transitionTypes={IR_AL_DETALLE}
      prefetch
      className={s.fila}
    >
      <span className={s.icono} style={color ? ({ "--c": color } as CSSProperties) : undefined} aria-hidden>
        {sesion.discipline_code ? <SportIcon discipline={sesion.discipline_code} size={17} /> : <Icon name="fuerza" size={17} />}
      </span>
      <span className={s.filaTexto}>
        <b>{tituloConTipo(sesion.title, sesion.tipo)}</b>
        {horario || sesion.status !== "planned" ? (
          <small>
            {[horario, sesion.status === "completed" ? "Hecha" : sesion.status === "skipped" ? "Omitida" : null]
              .filter(Boolean)
              .join(" · ")}
          </small>
        ) : null}
      </span>
      <ChevronRight className={s.chevron} aria-hidden />
    </Link>
    </Compartido>
  );
}

/* ──────────────────────────────────────────────────────────  Descanso */

/**
 * El día en foco no tiene entreno: se DICE, porque un hueco mudo se lee como
 * pantalla rota; y se distingue el descanso de hoy del día vacío de `?day=`.
 * Solo si no consta que entrenara: lo hecho por su cuenta va en su sitio
 * (`lo-hecho.tsx`), y si no se pudo leer o puede faltar algo, se dice eso y no
 * «Descanso»: no sabemos si ha descansado.
 */
function Descanso({ view, sinLeer, datos }: { view: HoyView; sinLeer: boolean; datos: EstadoDeLosDatos }) {
  const hoy = view.focusIsToday;
  const loUltimo = !hoy
    ? null
    : datos.tipo === "callado"
      ? `No nos ha llegado ninguna actividad desde el ${fechaCorta(datos.ultima)}`
      : datos.tipo === "ninguna"
        ? "No nos consta ninguna actividad reciente"
        : null;
  return (
    <section className={cn(s.tarjeta, s.calma)} data-tour="hoy-entreno" aria-labelledby="hoy-descanso">
      <p className={s.calmaCabeza}>
        <span className={s.deporte} style={{ "--c": "var(--marca-secundario-claro)" } as CSSProperties} aria-hidden>
          <Moon />
        </span>
        {hoy ? "Hoy" : view.focusLabel}
      </p>
      <h3 id="hoy-descanso">{sinLeer || loUltimo ? "Sin sesión" : hoy ? "Descanso" : "Sin entrenos"}</h3>
      <p>
        {sinLeer
          ? `${hoy ? "No tienes nada programado para hoy." : "Ese día no tienes nada programado."} No hemos podido leer tus actividades: si has entrenado, aquí no sale.`
          : loUltimo
            ? `No tienes nada programado para hoy. ${loUltimo}: si has entrenado, aquí no sale.`
            : hoy
              ? "No tienes nada programado para hoy. Descansar también cuenta: es cuando el cuerpo asimila la semana."
              : "Ese día no tienes nada programado."}
      </p>
      {hoy ? (
        <Link href="/actividades?subir=1" className={cn(s.menor, s.subir)}>
          <Upload aria-hidden />
          Subir entreno
        </Link>
      ) : null}
    </section>
  );
}

/** «Viernes 26» y la vuelta a hoy: solo cuando el día en foco no es hoy. */
function EnFoco({ view }: { view: HoyView }) {
  return (
    <div className={s.enFoco}>
      <span>En foco · {view.focusLabel}</span>
      <Link href="/" scroll={false}>
        <ChevronLeft className="size-4" aria-hidden />
        Volver a hoy
      </Link>
    </div>
  );
}

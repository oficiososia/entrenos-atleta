import type { ReactNode } from "react";
import Link from "next/link";
import {
  CircleCheck,
  Download,
  MapPin,
  MessageCircle,
  Moon,
  Play,
  RotateCcw,
  SkipForward,
  Upload,
  Watch,
} from "lucide-react";

import { updateAssignmentStatus } from "@/app/(app)/actions";
import { SubirActividad } from "@/components/actividades/subir-actividad";
import { AssignmentActionForm } from "@/components/agenda/assignment-action-form";
import { BotonDeEstado, SesionConEstado } from "@/components/agenda/estado-de-la-sesion";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { SinDatosDelReloj } from "@/components/agenda/sin-datos-del-reloj";
import { DescargarParaMiReloj } from "@/components/descargar-al-reloj/descargar-para-mi-reloj";
import { CabeceraDeFicha } from "@/components/detalle/cabecera-de-ficha";
import {
  BarraDeAccion,
  ChipDeFicha,
  CifrasDeCabecera,
  CuerpoDeFicha,
  LienzoDeFicha,
  SeccionDeFicha,
  TarjetaDeFicha,
} from "@/components/detalle/piezas";
import { BotonDondeHacerlo } from "@/components/donde-hacerlo/donde-hacerlo";
import { FeedbackSheet } from "@/components/hoy/feedback-sheet";
import { NotaDelEntrenadorVista } from "@/components/hoy/nota-del-entrenador";
import { SportIcon } from "@/components/icons/sport";
import { EnviarAlReloj } from "@/components/intervals-icu/enviar-al-reloj";
import { IR_AL_DETALLE, nombreCompartido } from "@/components/layout/transiciones";
import { hrefDeLaFicha, hrefDeLaFuerzaGuiada, idCompartido, type OrigenDeLaFicha } from "@/lib/detalle-sesion/enlace";
import { buttonClassName } from "@/components/ui/button-clases";
import { Icon } from "@/components/ui/icon";
import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";
import type { NotaDelEntrenador } from "@/lib/athlete/nota-del-entrenador";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import { formatosParaElReloj, motivoEnPantalla } from "@/lib/descargar-al-reloj/disponible";
import { disciplineColor } from "@/lib/design/tokens";
import { textosDelDescanso } from "@/lib/detalle-sesion/actividades-del-dia";
import { RODILLO_EN_LA_FICHA } from "@/lib/detalle-sesion/banderas";
import {
  accionPrincipal,
  cifrasDeLaFicha,
  cifrasDelEncadenado,
  claseDeFicha,
  fechaLarga,
  type AccionPrincipal,
  type EntradaDelDia,
} from "@/lib/detalle-sesion/ficha";
import { hojaPorBloques } from "@/lib/detalle-sesion/hoja";
import { duracionAlMinuto, pasosDeLaFicha, vaPorZonas } from "@/lib/detalle-sesion/pasos";
import { tieneSeries } from "@/lib/donde-hacerlo/sesion";
import type { LesionParaElDolor } from "@/lib/lesiones/dolor-del-atleta";
import { materialDeSesion } from "@/lib/workouts/material-de-sesion";

import { AccionesDeLaFicha, MarcarHechaDeLaFicha, type FilaDeAccion } from "./acciones-de-la-ficha";
import {
  CabezaDeTramo,
  EjerciciosDeFuerza,
  FilaDelUmbral,
  HojaDePiscina,
  hojaConZonas,
  MaterialDeLaSesion,
  TextoDelEntrenador,
  Transicion,
} from "./disciplinas";
import { FueraORodillo } from "./fuera-o-rodillo";
import { PerfilConPasos } from "./perfil-con-pasos";
import { EnRodillo } from "./rodillo";
import s from "./ficha.module.css";

/**
 * LA FICHA DE UNA SESIÓN PLANIFICADA (23-dic-2026, dirección A · Ficha de
 * `entrenos-archivo/2026-12-23-mockup-detalle`). Una pantalla empujada, como
 * en iOS: la vuelta con el nombre del origen, el icono y el título grandes
 * (que se pliegan en una barra con desenfoque), la fecha, las cifras de
 * cabecera y, según la disciplina, su versión:
 *
 *  · bici y carrera: el perfil por zonas (se toca un bloque y se lee su paso)
 *    y la lista de pasos con sus vatios o su ritmo;
 *  · natación: el material y la hoja de la piscina;
 *  · fuerza: los ejercicios con su vídeo o foto, y «Empezar» la guiada;
 *  · encadenado: los dos tramos seguidos, con su transición;
 *  · solo texto: lo que escribió el entrenador.
 *
 * Abajo, pegada con desenfoque, la acción principal; las demás, en la hoja del
 * «⋯». Solo pinta lo que la sesión trae: sin dato, no hay cifra ni sección.
 */

type Rangos = Partial<Record<"natacion" | "ciclismo" | "carrera", Record<string, string>>>;

export interface ContextoDeLaFicha {
  fecha: string;
  hoy: string;
  /** De dónde se abrió (`?desde=`): viaja al selector de sesiones y a la fuerza guiada. */
  origen: OrigenDeLaFicha | null;
  /** La sesión que se pulsó (`?sesion=`): la que lleva el elemento compartido. */
  pedida: string | null;
  /** Su nombre de pila, para el sello al marcar hecha. */
  nombre: string | null;
  notas: ReadonlyMap<string, NotaDelEntrenador>;
  rangosDeZona: Rangos;
  conIntervals: boolean;
  relojAutomatico: boolean;
  /** ¿Tiene entrenador? Decide «Preguntar a…» en una sesión de solo texto. */
  conEntrenador: boolean;
  /** Con lesión abierta, el dolor por sesión; null = no se pide. */
  dolor: Record<string, number | null> | null;
  lesionesDelDolor: readonly LesionParaElDolor[];
  pendientesDelDia: number;
}

const GRANDE = buttonClassName({ variant: "oro", size: "grande" });
const GRANDE_BORDE = buttonClassName({ variant: "outline", size: "grande" });
const DEPORTE = { natacion: "Natación", ciclismo: "Bici", carrera: "Carrera" } as const;

/** «1:30 h», «25 min»: la regla de toda la ficha (`partesDeDuracion`). */
function duracionEscrita(segundos: number | null | undefined): string | null {
  return segundos ? duracionAlMinuto(segundos) : null;
}

function nombreDelTramo(a: AthleteAssignment): string {
  if (a.strength.length > 0) return "Fuerza";
  return a.discipline_code ? DEPORTE[a.discipline_code] : "Sesión";
}

/* ──────────────────────────────────────────────────────────  Las acciones */

/** Las filas del «⋯» de UNA sesión y sus controles de verdad, sin pintar. */
function accionesDe(a: AthleteAssignment, c: ContextoDeLaFicha, principal: AccionPrincipal | "otra", sufijo: string) {
  const filas: FilaDeAccion[] = [];
  const ocultos: ReactNode[] = [];
  const pendiente = a.status === "planned";
  const conActividad = a.actividades_emparejadas.length > 0;
  const entrenador = c.notas.get(a.id)?.nombre ?? null;
  const poner = (fila: FilaDeAccion, control: ReactNode) => {
    filas.push({ ...fila, titulo: fila.titulo + sufijo });
    ocultos.push(
      <div key={fila.clave} data-accion={fila.clave}>
        {control}
      </div>,
    );
  };

  if (pendiente && principal !== "marcar-hecha") {
    poner(
      { clave: `hecha-${a.id}`, titulo: "Marcar como hecha", detalle: "Sin subir nada", icono: <CircleCheck aria-hidden /> },
      <SesionConEstado id={a.id} status={a.status} esHoy={c.fecha === c.hoy} pendientesDelDia={c.pendientesDelDia} titulo={a.title}>
        <MarcarHechaDeLaFicha nombre={c.nombre} />
      </SesionConEstado>,
    );
  }
  if (!conActividad && c.fecha <= c.hoy && a.status !== "skipped" && principal !== null) {
    poner(
      { clave: `subir-${a.id}`, titulo: "Subir actividad", detalle: "El .FIT de tu reloj", icono: <Upload aria-hidden /> },
      <SubirActividad asignacionId={a.id} dia={a.scheduled_date} variante="outline" />,
    );
  }
  const reloj = formatosParaElReloj(a);
  if (pendiente && reloj.ok && principal !== "descargar") {
    poner(
      { clave: `descargar-${a.id}`, titulo: "Descargar para mi reloj", detalle: "El fichero, con tus zonas en cada paso", icono: <Download aria-hidden /> },
      <DescargarParaMiReloj id={a.id} titulo={a.title} disponibilidad={reloj} />,
    );
  }
  if (pendiente && c.relojAutomatico && c.fecha >= c.hoy) {
    poner(
      { clave: `enviar-${a.id}`, titulo: "Enviar al reloj", detalle: "Por tu conexión con el reloj", icono: <Watch aria-hidden /> },
      <EnviarAlReloj desde={a.scheduled_date} ariaLabel={`Enviar «${a.title}» al reloj`} />,
    );
  }
  if (tieneSeries(a)) {
    poner(
      { clave: `donde-${a.id}`, titulo: "Dónde hacerlo", detalle: "Un sitio y una ruta para las series", icono: <MapPin aria-hidden /> },
      <BotonDondeHacerlo sesion={a} />,
    );
  }
  if (pendiente) {
    poner(
      {
        clave: `saltar-${a.id}`,
        titulo: "Saltar esta sesión",
        detalle: `${entrenador ?? "Tu entrenador"} lo verá`,
        icono: <SkipForward aria-hidden />,
        peligro: true,
      },
      <AssignmentActionForm action={updateAssignmentStatus}>
        <input type="hidden" name="id" value={a.id} />
        <BotonDeEstado valor="skipped" icono={null} contexto={a.title}>
          Saltar
        </BotonDeEstado>
      </AssignmentActionForm>,
    );
  } else if (principal !== "reabrir") {
    poner(
      { clave: `reabrir-${a.id}`, titulo: "Reabrir", detalle: "Vuelve a quedar pendiente", icono: <RotateCcw aria-hidden /> },
      <AssignmentActionForm action={updateAssignmentStatus}>
        <input type="hidden" name="id" value={a.id} />
        <BotonDeEstado valor="planned" icono={null} contexto={a.title}>
          Reabrir
        </BotonDeEstado>
      </AssignmentActionForm>,
    );
  }
  return { filas, ocultos };
}

/** El botón de la barra de abajo. */
function Principal({ a, c, principal }: { a: AthleteAssignment; c: ContextoDeLaFicha; principal: AccionPrincipal }) {
  switch (principal) {
    case "empezar-fuerza":
      return (
        <Link
          href={hrefDeLaFuerzaGuiada(a.id, { empezar: true, desde: c.origen })}
          transitionTypes={IR_AL_DETALLE}
          className={`pulsable ${GRANDE}`}
        >
          <Play className="size-5" aria-hidden />
          Empezar
        </Link>
      );
    case "descargar":
      return <DescargarParaMiReloj id={a.id} titulo={a.title} disponibilidad={formatosParaElReloj(a)} claseDelBoton={GRANDE} />;
    case "preguntar":
      return (
        <Link href="/coach" className={`pulsable ${GRANDE}`}>
          <MessageCircle className="size-5" aria-hidden />
          Preguntar a {c.notas.get(a.id)?.nombre ?? "tu entrenador"}
        </Link>
      );
    case "marcar-hecha":
      return (
        <SesionConEstado id={a.id} status={a.status} esHoy={c.fecha === c.hoy} pendientesDelDia={c.pendientesDelDia} titulo={a.title}>
          <MarcarHechaDeLaFicha nombre={c.nombre} />
        </SesionConEstado>
      );
    case "ver-actividad":
      return (
        <Link href={`/actividades/${a.actividades_emparejadas[0]!.activity.id}`} transitionTypes={IR_AL_DETALLE} className={`pulsable ${GRANDE}`}>
          Ver la actividad
        </Link>
      );
    case "reabrir":
      return (
        <AssignmentActionForm action={updateAssignmentStatus}>
          <input type="hidden" name="id" value={a.id} />
          <BotonDeEstado valor="planned" icono={<RotateCcw className="size-5" aria-hidden />} className={GRANDE_BORDE} iconoClassName="size-5" contexto={a.title}>
            Reabrir
          </BotonDeEstado>
        </AssignmentActionForm>
      );
    default:
      // Hecha y sin actividad: su .FIT, a mano (solo hoy y antes).
      return c.fecha <= c.hoy ? (
        <SubirActividad asignacionId={a.id} dia={a.scheduled_date} variante="outline" className="w-full" />
      ) : null;
  }
}

/* ───────────────────────────────────────────────────  El cuerpo de una sesión */

/** La versión de la ficha que le toca a la sesión, sin su cabecera. */
function CuerpoDeLaSesion({ a, c, compacto = false }: { a: AthleteAssignment; c: ContextoDeLaFicha; compacto?: boolean }) {
  const clase = claseDeFicha(a);
  const rangos = a.discipline_code ? c.rangosDeZona[a.discipline_code] : undefined;
  // Sin umbral en ese deporte los pasos solo pueden decir su zona: la última
  // fila lleva a ponerlo. (Una lectura fallida de las zonas se ve igual.)
  const sinUmbral = !rangos || Object.keys(rangos).length === 0;

  if (clase === "fuerza") {
    return compacto ? (
      <EjerciciosDeFuerza items={a.strength} />
    ) : (
      <SeccionDeFicha titulo="Ejercicios" detalle="Toca uno para verlo">
        <EjerciciosDeFuerza items={a.strength} />
      </SeccionDeFicha>
    );
  }

  if (clase === "natacion") {
    const material = a.bloques?.material ?? materialDeSesion(a.structure?.steps ?? []);
    // Un entreno del catálogo llega en una lista: se agrupa por bloques si
    // el segmentador los reconoce (`lib/detalle-sesion/hoja.ts`).
    const entreno = (a.structure ? hojaPorBloques(a.structure, "natacion") : null) ?? a.bloques;
    const conZonas = entreno ? hojaConZonas(entreno) : vaPorZonas(a.structure?.steps);
    const umbral = sinUmbral && conZonas ? <FilaDelUmbral deporte="natacion" /> : null;
    const hoja = entreno ? (
      <HojaDePiscina entreno={entreno} rangos={rangos} pie={umbral} />
    ) : (
      <TarjetaDeFicha>
        <PerfilConPasos pasos={pasosDeLaFicha(a.structure, { rangos, enMetros: true })} conPerfil={false} />
        {umbral}
      </TarjetaDeFicha>
    );
    if (compacto) return hoja;
    return (
      <>
        {material.length > 0 ? (
          <SeccionDeFicha titulo="Material">
            <MaterialDeLaSesion material={material} />
          </SeccionDeFicha>
        ) : null}
        <SeccionDeFicha titulo="La hoja de la piscina">
          {hoja}
        </SeccionDeFicha>
      </>
    );
  }

  if (clase === "bici" || clase === "carrera") {
    const pasos = pasosDeLaFicha(a.structure, { rangos });
    const fuera = (
      <TarjetaDeFicha>
        <PerfilConPasos pasos={pasos} etiqueta={`Perfil de «${a.title}»`} />
        {sinUmbral && vaPorZonas(a.structure?.steps) ? <FilaDelUmbral deporte={clase === "bici" ? "ciclismo" : "carrera"} /> : null}
      </TarjetaDeFicha>
    );
    if (compacto) return fuera;
    // El rodillo, tras su bandera (apagada: `lib/detalle-sesion/banderas.ts`).
    const conRodillo = clase === "bici" && RODILLO_EN_LA_FICHA && a.status === "planned";
    return (
      <SeccionDeFicha titulo="Paso a paso" detalle={pasos.cuantos > 1 ? `${pasos.cuantos} pasos` : undefined}>
        {conRodillo ? (
          <FueraORodillo
            fuera={fuera}
            rodillo={
              <EnRodillo
                entrada={{
                  structure: a.structure,
                  textos: { titulo: a.title, descripcion: a.description },
                  conPotencia: Object.values(rangos ?? {}).some((r) => /\bW\b/.test(r)),
                  duracionPlanificadaS: a.planned?.duration_s ?? null,
                }}
                rangos={rangos}
              />
            }
          />
        ) : (
          fuera
        )}
      </SeccionDeFicha>
    );
  }

  const texto = a.description.trim() !== a.title.trim() ? a.description.trim() : "";
  const sinFichero = formatosParaElReloj(a);
  const contenido = (
    <TextoDelEntrenador texto={texto} motivo={a.status === "planned" && !sinFichero.ok ? motivoEnPantalla(sinFichero.motivo) : null} />
  );
  return compacto ? contenido : <SeccionDeFicha titulo="La sesión">{contenido}</SeccionDeFicha>;
}

/* ───────────────────────────────────────────────────────────────  La ficha */

export function FichaDeSesion({
  entrada,
  entradas,
  contexto: c,
  volver,
  pie,
}: {
  entrada: EntradaDelDia<AthleteAssignment>;
  /** Todas las fichas del día: con más de una, el selector de arriba. */
  entradas: readonly EntradaDelDia<AthleteAssignment>[];
  contexto: ContextoDeLaFicha;
  volver: { href: string; texto: string };
  /** Lo que va al final y es del DÍA, no de la sesión: el tiempo, el grupo, lo suelto. */
  pie?: ReactNode;
}) {
  const sesiones = entrada.sesiones;
  // La sesión de la que habla la barra: la primera pendiente, o la primera.
  const activa = sesiones.find((x) => x.status === "planned") ?? sesiones[0]!;
  const primera = sesiones[0]!;
  const principal = accionPrincipal(activa, { fecha: c.fecha, hoy: c.hoy, conEntrenador: c.conEntrenador });
  const titulo = entrada.encadenado ? sesiones.map(nombreDelTramo).join(" + ") : primera.title;
  const idTitulo = `ficha-${primera.id}`;

  const acciones = sesiones.map((x) =>
    accionesDe(x, c, x.id === activa.id ? principal : "otra", entrada.encadenado ? `: ${nombreDelTramo(x).toLocaleLowerCase("es")}` : ""),
  );
  const todas = sesiones.every((x) => x.status === "completed");
  const omitida = sesiones.every((x) => x.status === "skipped");
  // Pasó el día y sigue pendiente, sin actividad que la acompañe: no se da
  // por hecha ni por perdida, se dice que no consta.
  const sinHacer = c.fecha < c.hoy && sesiones.some((x) => x.status === "planned" && x.actividades_emparejadas.length === 0);
  const barra = <Principal a={activa} c={c} principal={principal} />;

  return (
    <LienzoDeFicha>
      <CabeceraDeFicha
        volver={volver}
        titulo={titulo}
        idDelTitulo={idTitulo}
        // La pareja se forma con la sesión que se pulsó, sea la primera del día o no.
        compartido={nombreCompartido.sesion(idCompartido(sesiones, c.pedida) ?? primera.id)}
        iconoDoble={entrada.encadenado}
        tinte={primera.strength.length > 0 ? undefined : disciplineColor(primera.discipline_code)}
        tinteDelTexto={primera.strength.length > 0 ? undefined : disciplineColor(primera.discipline_code)}
        icono={sesiones.map((x) =>
          x.strength.length > 0 ? <Icon key={x.id} name="fuerza" /> : <SportIcon key={x.id} discipline={x.discipline_code} />,
        )}
        linea={
          <>
            <span>
              {fechaLarga(c.fecha)}
              {primera.scheduled_time ? `, ${primera.scheduled_time.slice(0, 5)}` : ""}
            </span>
            {todas ? (
              <ChipDeFicha tono="hecho">Hecha</ChipDeFicha>
            ) : omitida ? (
              <ChipDeFicha tono="aviso">Omitida</ChipDeFicha>
            ) : c.fecha === c.hoy ? (
              <ChipDeFicha tono="acento">Hoy</ChipDeFicha>
            ) : sinHacer ? (
              <ChipDeFicha tono="aviso">Sin hacer</ChipDeFicha>
            ) : null}
            {!entrada.encadenado && primera.tipo ? <ChipDeFicha>{primera.tipo}</ChipDeFicha> : null}
          </>
        }
        acciones={
          <AccionesDeLaFicha titulo={titulo} filas={acciones.flatMap((x) => x.filas)}>
            {acciones.flatMap((x) => x.ocultos)}
          </AccionesDeLaFicha>
        }
      />

      <CuerpoDeFicha>
        <CifrasDeCabecera cifras={entrada.encadenado ? cifrasDelEncadenado(sesiones) : cifrasDeLaFicha(primera)} />
        {sinHacer ? (
          <AvisoEnLinea tono="advertencia" role="note" titulo="No consta que la hicieras" className={s.aviso}>
            Si la hiciste, márcala como hecha o sube la actividad.
          </AvisoEnLinea>
        ) : null}
        {sesiones.some((x) => x.sin_datos_del_reloj) ? <SinDatosDelReloj conIntervals={c.conIntervals} className={s.aviso} /> : null}
        {entradas.length > 1 ? (
          <SelectorSegmentadoDeEnlaces
            className={s.selector}
            etiqueta="Sesiones del día"
            valor={entrada.id}
            opciones={entradas.map((e) => ({
              id: e.id,
              etiqueta: e.etiqueta,
              href: hrefDeLaFicha(c.fecha, { sesion: e.id, desde: c.origen }),
            }))}
          />
        ) : null}

        {entrada.encadenado ? (
          <SeccionDeFicha titulo="Los dos tramos, seguidos">
            {sesiones.map((x, i) => (
              <div key={x.id}>
                {i > 0 ? <Transicion /> : null}
                <TarjetaDeFicha>
                  <CabezaDeTramo
                    deporte={x.discipline_code}
                    titulo={x.title}
                    cifra={duracionEscrita(x.planned?.duration_s)}
                  />
                </TarjetaDeFicha>
                <div className={s.bloque}>
                  <CuerpoDeLaSesion a={x} c={c} compacto />
                </div>
              </div>
            ))}
          </SeccionDeFicha>
        ) : (
          <CuerpoDeLaSesion a={primera} c={c} />
        )}

        {sesiones.map((x) => {
          const nota = c.notas.get(x.id) ?? null;
          return nota ? (
            <div key={x.id} className={s.bloque}>
              <NotaDelEntrenadorVista nota={nota} />
            </div>
          ) : null;
        })}

        {/* «¿Cómo te ha ido?»: no se pregunta antes de que llegue el día. */}
        {sesiones
          .filter((x) => x.status !== "planned" || c.fecha <= c.hoy)
          .map((x) => (
            <SeccionDeFicha
              key={x.id}
              titulo="¿Cómo te ha ido?"
              detalle={entrada.encadenado ? nombreDelTramo(x) : undefined}
              id={`${idTitulo}-fb-${x.id}`}
            >
              <TarjetaDeFicha className={s.relleno}>
                <FeedbackSheet
                  enLinea
                  target={{ id: x.id, title: x.title, when: "", rpe: x.athlete_rpe, feeling: x.athlete_feeling, feedback: x.athlete_feedback }}
                  dolor={c.dolor ? (c.dolor[x.id] ?? null) : undefined}
                  lesionesDelDolor={c.lesionesDelDolor}
                />
              </TarjetaDeFicha>
            </SeccionDeFicha>
          ))}

        {pie}
      </CuerpoDeFicha>

      {barra ? <BarraDeAccion etiqueta="Acción principal">{barra}</BarraDeAccion> : null}
    </LienzoDeFicha>
  );
}

/* ─────────────────────────────────────────────────────────────  Descanso */

/**
 * Un día de descanso de verdad: ni plan ni actividades. Si entrenó por su
 * cuenta, el día es `FichaDeLoHecho` (`./actividades-del-dia.tsx`), no este.
 * Hoy y antes ofrece «Subir actividad»; un día por llegar, no.
 */
export function FichaDeDescanso({
  fecha,
  hoy,
  volver,
  pie,
}: {
  fecha: string;
  hoy: string;
  volver: { href: string; texto: string };
  pie?: ReactNode;
}) {
  const { titulo, detalle } = textosDelDescanso(fecha, hoy);
  return (
    <LienzoDeFicha>
      <CabeceraDeFicha
        volver={volver}
        titulo="Descanso"
        icono={<Moon />}
        linea={
          <>
            <span>{fechaLarga(fecha)}</span>
            {fecha === hoy ? <ChipDeFicha tono="acento">Hoy</ChipDeFicha> : null}
          </>
        }
      />
      <CuerpoDeFicha>
        <TarjetaDeFicha className={s.descanso}>
          <b>{titulo}</b>
          {detalle ? <span>{detalle}</span> : null}
          {detalle ? <SubirActividad dia={fecha} variante="outline" className={s.descansoAccion} /> : null}
        </TarjetaDeFicha>
        {pie}
      </CuerpoDeFicha>
    </LienzoDeFicha>
  );
}

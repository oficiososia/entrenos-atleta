import type { Metadata } from "next";
import { leerEstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico-servidor";
import {
  buildMonthGrid,
  fetchCalendarMonthOrThrow,
  monthRange,
  tramoConDatosDeLaPeticion,
  type CalendarMonth,
} from "@/lib/athlete/calendar";
import { lecturaDeFormaDelPmc, type LecturaDeForma } from "@/lib/athlete/semana-del-calendario";
import { estadoDeLaForma, formaHasta } from "@/lib/athlete/datos-de-la-forma";
import { SEMANAS_ANTERIORES } from "@/lib/athlete/lo-hecho";
import { sesionesDeLosDias } from "@/lib/athlete/resumen-semanal";
import { leerDatosDeLaForma } from "@/lib/athlete/ventana-reciente";
import { lunesDe, sumarDias } from "@/lib/athlete/vista-del-calendario";
import { todayIso } from "@/lib/athlete/agenda";
import { fetchMyGoalEvents, type GoalEvent } from "@/lib/athlete/goal-events";
import { etiquetaDistancia } from "@/lib/athlete/goal-distances";
import { carreraDelHero, diasHasta } from "@/lib/athlete/carrera-objetivo";
import { getPmcForecastForAthlete } from "@/lib/actividades/cached-queries";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { etiquetaDelResumen, vientoCorto, type ResumenDelDia } from "@/lib/meteo/resumen-del-dia";
import { leerTiempoDeLaSemana, PieDelTiempoDeLaSemana } from "@/components/meteo/tiempo-de-la-semana";
import { CalendarLoadError } from "@/components/calendario/calendar-load-error";
import { AgendaDelMes, type ObjetivoDeLaAgenda } from "@/components/calendario/agenda-del-mes";
import { AgendaEsqueleto } from "@/components/calendario/agenda-esqueleto";
import { diaDeLaAgenda, type CarreraDelDia, type DiaDeLaAgenda, type TiempoDeLaAgenda } from "@/components/calendario/agenda";
import { vistaDeLaAgenda } from "@/components/calendario/agenda-url";
import { diaDeLaSemana } from "@/components/calendario/fecha";
import { serieDelPmc } from "@/components/forma/serie";
import type { PuntoDeLaPmc } from "@/components/forma/forma";
import { DIA_LARGO, MONTH_NAMES, pad2 } from "@/components/calendario/labels";
import { PlanVacio } from "@/components/calendario/plan-vacio";
import { SemanaDeLaAgenda } from "@/components/calendario/semana-de-la-agenda";
import { Page } from "@/components/layout/layouts";
import { CambioDeContenido, Pantalla, Revelado } from "@/components/layout/transiciones";
import styles from "@/components/calendario/agenda.module.css";

/**
 * Pantalla «Calendario» (dirección A · Agenda del mockup del 23-dic-2026):
 * UNA página que se desplaza. Arriba, el título grande («Diciembre 2026») que
 * al subir se pliega en una barra con blur que conserva la fila L–D; la
 * carrera objetivo con su cuenta atrás; la rejilla del mes con un punto por
 * sesión; el asa que la pliega a la semana; el día elegido y, al final, «Tu
 * forma».
 *
 * ── QUÉ HACE EL SERVIDOR Y QUÉ EL CLIENTE ──────────────────────────────────
 * El servidor lee el MES entero de una vez —sus semanas enteras y la de antes
 * (para «La semana pasada»)—, el PMC del rango, el tiempo, las carreras y el
 * reloj, y escribe cada casilla (`agenda.ts`) y cada semana
 * (`SemanaDeLaAgenda`). Elegir un día, ir a otra semana del mes o pasar de mes
 * a semana NO pide nada: la agenda (`agenda-del-mes.tsx`) solo cambia lo que
 * enseña y reescribe la URL. Cambiar de mes sí navega: el esqueleto con la
 * forma de la rejilla y, al llegar, un fundido.
 *
 * ── ERROR ≠ VACÍO ──────────────────────────────────────────────────────────
 * Se llama a `fetchCalendarMonthOrThrow`: si la consulta se cae, se pinta el
 * fallo (con su motivo y reintento), nunca un mes en blanco. El PMC, el
 * tiempo y las carreras pueden fallar sin tumbar el mes: cada uno lo dice en
 * su sitio.
 */

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

/** La forma se dibuja 35 días hacia atrás desde el día elegido: se lee con margen. */
const MARGEN_DE_LA_FORMA = 42;

/**
 * Un año de historia como poco: cuesta lo mismo (la serie se calcula entera y
 * se recorta) y, si la forma acaba en un día anterior a este mes, sus seis
 * semanas están. Al cliente va solo lo que se pinta.
 */
const HISTORICO_MINIMO = 365;

type FormaLeida =
  | { estado: "error" }
  | { estado: "ok"; pmc: Awaited<ReturnType<typeof getPmcForecastForAthlete>>; lectura: LecturaDeForma };

async function leerForma(primero: string, ultimo: string, hoy: string): Promise<FormaLeida> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "error" };
  try {
    const desde = sumarDias(primero, -MARGEN_DE_LA_FORMA);
    const historico = Math.max(HISTORICO_MINIMO, diasEntre(desde, hoy) + 1);
    const futuro = Math.max(0, diasEntre(hoy, sumarDias(ultimo, 14)));
    const pmc = await getPmcForecastForAthlete(athleteId, historico, futuro);
    const lectura = lecturaDeFormaDelPmc(pmc);
    return lectura.estado === "error" ? { estado: "error" } : { estado: "ok", pmc, lectura };
  } catch (e) {
    console.error("[calendario] PMC", e);
    return { estado: "error" };
  }
}

/**
 * Hasta qué día se sabe la forma (`null` = hasta hoy). El mes en curso ya trae
 * la semana pasada, esta y el tramo con datos (`fetchCalendarMonthOrThrow`): no
 * se lee nada más. En otro mes, `deOtroMes` trae la ventana de «Hoy».
 */
async function leerFormaHasta(
  forma: FormaLeida,
  data: CalendarMonth,
  hoy: string,
  deOtroMes: Awaited<ReturnType<typeof leerDatosDeLaForma>> | null,
): Promise<string | null> {
  if (forma.estado === "error") return null;
  let datos = deOtroMes;
  if (!datos) {
    const lunes = lunesDe(hoy);
    const [desde, hasta] = [sumarDias(lunes, -7), sumarDias(lunes, 6)];
    const athleteId = await currentAthleteIdOrNull();
    const tramo = athleteId ? await tramoConDatosDeLaPeticion(athleteId) : undefined;
    datos = {
      // Más atrás de la ventana de «Hoy» decide el PMC, como en ella: el mismo día en las tres pantallas.
      tramo: tramo && tramo.ultima.slice(0, 10) < sumarDias(lunes, -7 * SEMANAS_ANTERIORES) ? null : tramo,
      sesiones: sesionesDeLosDias([...data.days.values()].filter((d) => d.date >= desde && d.date <= hasta)),
    };
  }
  return formaHasta(estadoDeLaForma({ hoy, ...datos, serie: forma.pmc.historical }));
}

/** Las carreras del atleta y las de su grupo; `null` = no se pudieron leer. */
async function leerCarreras(): Promise<GoalEvent[] | null> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return null;
  try {
    return await fetchMyGoalEvents(await createClient(), athleteId);
  } catch (e) {
    console.error("[calendario] carreras", e);
    return null;
  }
}

/** «10K · Logroño»: lo que la fila de la carrera dice debajo de su nombre (la prioridad ya va en su chip). */
function detalleDeLaCarrera(c: GoalEvent): string | null {
  const distancia = c.carrera?.distancia_oficial?.trim() || (c.distance && c.distance !== "custom" ? etiquetaDistancia(c.distance) : null);
  const partes = [distancia, c.carrera?.lugar?.trim() || null].filter((x): x is string => !!x);
  return partes.length > 0 ? partes.join(" · ") : null;
}

function tiempoDeLaAgenda(r: ResumenDelDia): TiempoDeLaAgenda {
  return {
    icono: r.icono,
    max: Math.round(r.maxC),
    min: Math.round(r.minC),
    viento: r.viento ? vientoCorto(r.viento) : null,
    lluvia: r.probLluviaPct != null ? Math.round(r.probLluviaPct) : null,
    llueve: r.llueve,
    dicho: etiquetaDelResumen(r, DIA_LARGO[diaDeLaSemana(r.fecha)]),
  };
}

/** ¿Hay algo (entreno o actividad) en los días que cumplen `cuenta`? */
function hayAlgo(data: CalendarMonth, cuenta: (fecha: string) => boolean): boolean {
  return Array.from(data.days.values()).some(
    (d) => cuenta(d.date) && (d.assignments.length > 0 || d.loose_activities.length > 0),
  );
}

async function Agenda({
  year,
  month,
  modo,
  dia,
  hoy,
}: {
  year: number;
  month: number;
  modo: "mes" | "semana";
  dia: string;
  hoy: string;
}) {
  const prefijo = `${year}-${pad2(month)}`;
  const semanas = buildMonthGrid(year, month).rows.filter((row) => row.some((d) => d.startsWith(prefijo)));
  const lunes = semanas.map((s) => s[0]);
  const primero = semanas[0][0];
  const ultimo = semanas[semanas.length - 1][6];
  const todos = semanas.flat();

  // ¿El mes que se ve trae la semana pasada y esta? (se lee una semana de más por delante).
  const conHoy = primero <= hoy && hoy <= ultimo;
  const [mes, forma, tiempo, reloj, carreras, deOtroMes] = await Promise.all([
    fetchCalendarMonthOrThrow(year, month, { first: sumarDias(primero, -7), last: ultimo }).then(
      (d) => ({ ok: true as const, d }),
      (e: unknown) => ({ ok: false as const, e }),
    ),
    leerForma(primero, ultimo, hoy),
    leerTiempoDeLaSemana(todos),
    leerEstadoDelReloj(),
    leerCarreras(),
    conHoy ? null : currentAthleteIdOrNull().then((id) => (id ? leerDatosDeLaForma(id, hoy) : null)),
  ]);

  if (!mes.ok) {
    return (
      <CalendarLoadError
        detail={mes.e instanceof Error ? mes.e.message : String(mes.e)}
        monthLabel={`${MONTH_NAMES[month - 1]} de ${year}`}
      />
    );
  }
  const data = mes.d;

  const hasta = await leerFormaHasta(forma, data, hoy, deOtroMes);
  const lecturaDeLaForma: LecturaDeForma = forma.estado === "ok" && forma.lectura.estado === "ok" ? { ...forma.lectura, hasta } : { estado: "error" };
  // La MISMA serie que Hoy (`components/forma/serie`): un día, unas cifras.
  const inicioDeLaForma = sumarDias(hasta && hasta < primero ? hasta : primero, -MARGEN_DE_LA_FORMA);
  const serieDeLaForma: PuntoDeLaPmc[] | null =
    forma.estado === "ok" ? serieDelPmc(forma.pmc).filter((p) => p.date >= inicioDeLaForma) : null;

  const carrerasPorDia = new Map<string, CarreraDelDia[]>();
  for (const c of carreras ?? []) {
    const lista = carrerasPorDia.get(c.event_date) ?? [];
    lista.push({ nombre: c.name, prioridad: c.priority, detalle: detalleDeLaCarrera(c) });
    carrerasPorDia.set(c.event_date, lista);
  }
  const dias: Record<string, DiaDeLaAgenda> = {};
  for (const f of todos) dias[f] = diaDeLaAgenda(f, data.days.get(f), hoy, carrerasPorDia.get(f) ?? []);

  const porDia = tiempo.estado === "ok" ? tiempo.porDia : {};
  const tiempoDeLosDias: Record<string, TiempoDeLaAgenda> = {};
  for (const [f, r] of Object.entries(porDia)) tiempoDeLosDias[f] = tiempoDeLaAgenda(r);

  const hero = carreras ? carreraDelHero(carreras, hoy) : null;
  const objetivo: ObjetivoDeLaAgenda | null = hero
    ? {
        nombre: hero.carrera.name,
        fecha: hero.carrera.event_date,
        dias: diasHasta(hero.carrera.event_date, hoy),
        objetivo: hero.objetivo,
      }
    : null;

  const bloquesDeSemana: Record<string, React.ReactNode> = {};
  for (const l of lunes) {
    const domingo = sumarDias(l, 6);
    const vacia = !hayAlgo(data, (d) => d >= l && d <= domingo);
    bloquesDeSemana[l] = (
      <SemanaDeLaAgenda
        lunes={l}
        days={data.days}
        hoy={hoy}
        forma={lecturaDeLaForma}
        tiempo={porDia}
        relojAutomatico={reloj.automatico}
        vacio={
          vacia ? <PlanVacio periodo="esta semana" ultimoDia={domingo} year={year} saltoA="semana" /> : null
        }
      />
    );
  }

  // «Vacío» habla del MES: lo de los días de los meses de al lado no cuenta.
  const mesVacio = !hayAlgo(data, (d) => d.startsWith(prefijo));

  return (
    <>
      <AgendaDelMes
        hoy={hoy}
        year={year}
        month={month}
        modoInicial={modo}
        diaInicial={dia}
        semanas={lunes}
        dias={dias}
        tiempo={tiempoDeLosDias}
        forma={serieDeLaForma}
        formaHasta={hasta}
        objetivo={objetivo}
        bloquesDeSemana={bloquesDeSemana}
        avisoDelMes={
          mesVacio ? (
            <PlanVacio periodo={MONTH_NAMES[month - 1]} ultimoDia={monthRange(year, month).last} year={year} saltoA="mes" />
          ) : null
        }
      />
      <div className={styles.pie}>
        <PieDelTiempoDeLaSemana t={tiempo} />
      </div>
    </>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; sem?: string; ym?: string; dia?: string }>;
}) {
  const params = await searchParams;
  const hoy = todayIso();
  const vista = vistaDeLaAgenda(params, hoy);
  const clave = `${vista.year}-${pad2(vista.month)}`;
  const prefijo = `${vista.year}-${pad2(vista.month)}`;
  const filas =
    vista.modo === "semana"
      ? 1
      : buildMonthGrid(vista.year, vista.month).rows.filter((row) => row.some((d) => d.startsWith(prefijo))).length;

  return (
    <Pantalla>
      <Page className={styles.pagina}>
        {/* Cambiar de mes funde el viejo con el nuevo; elegir un día o pasar
            a la semana no cambia la clave (lo hace el cliente). */}
        <CambioDeContenido clave={clave} nombre="agenda-mes">
          <Revelado key={clave} fallback={<AgendaEsqueleto filas={filas} />}>
            <Agenda year={vista.year} month={vista.month} modo={vista.modo} dia={vista.dia} hoy={hoy} />
          </Revelado>
        </CambioDeContenido>
      </Page>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Calendario" };

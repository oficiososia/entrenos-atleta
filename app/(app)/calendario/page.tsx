import { leerEstadoDelReloj } from "@/lib/intervals-icu/reloj-automatico-servidor";
import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarCheck2,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  buildMonthGrid,
  fetchCalendarMonthOrThrow,
  monthRange,
  type CalendarMonth,
} from "@/lib/athlete/calendar";
import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import {
  cumplidoPorDeporte,
  resumenDeLaSemana,
  semanaIso,
  type LecturaDeForma,
  type PuntoDeForma,
} from "@/lib/athlete/semana-del-calendario";
import {
  diasDeLaSemana,
  hrefMes,
  lunesDe,
  hrefSemana,
  mesDeLaSemana,
  semanaDelMes,
  sumarDias,
  vistaDelCalendario,
} from "@/lib/athlete/vista-del-calendario";
import { getPmcForecastForAthlete } from "@/lib/actividades/cached-queries";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { CalendarLoadError } from "@/components/calendario/calendar-load-error";
import { fechaCorta, rangoCorto } from "@/components/calendario/dias";
import { Mes } from "@/components/calendario/mes";
import { VistaSemana } from "@/components/calendario/vista-semana";
import { AvisoDeSemana } from "@/components/calendario/aviso-de-semana";
import { leerTiempoDeLaSemana, PieDelTiempoDeLaSemana } from "@/components/meteo/tiempo-de-la-semana";
import { MONTH_NAMES, pad2 } from "@/components/calendario/labels";
import { EmptyState } from "@/components/ui/empty-state";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";
import { Page } from "@/components/layout/layouts";
import styles from "@/components/calendario/calendario.module.css";
import {
  CambioDeContenido,
  PERIODO_ANTERIOR,
  PERIODO_SIGUIENTE,
  Pantalla,
} from "@/components/layout/transiciones";
import { DeslizarPeriodo } from "@/components/calendario/deslizar-periodo";
import { Cielo } from "@/components/layout/cielo";
import { EntradaEscalonada } from "@/components/layout/entrada-escalonada";

/**
 * Pantalla «Calendario», con sus DOS vistas (handoff de Nexo, «Pantallas →
 * Calendario»), que se eligen con el control segmentado Semana / Mes y viven
 * en la URL (`lib/athlete/vista-del-calendario.ts`): así el servidor pinta la
 * buena a la primera, sin parpadeo ni JS.
 *
 *  · SEMANA (por defecto): «Semana 44» y su rango, la tarjeta de volumen con
 *    la barra apilada por disciplina y la lista de los siete días
 *    (`components/calendario/vista-semana.tsx`).
 *  · MES: un calendario de mes de verdad —rejilla de siete columnas, puntos
 *    por deporte en el móvil y fichas desde 768 px, con la columna de la
 *    semana a la izquierda y el total del mes al pie—
 *    (`components/calendario/mes.tsx`).
 *
 * ── QUÉ SE LEE ─────────────────────────────────────────────────────────────
 *  · Siempre semanas ENTERAS (del lunes al domingo): una semana a caballo
 *    entre dos meses se resume entera, no a medias.
 *  · El PMC (real hasta hoy + la previsión de lo puesto) da el TSS hecho de
 *    cada día y la forma del domingo. Si no se puede leer, el resumen dice «—»
 *    en esas cifras; el resto de la pantalla no depende de él.
 *  · Las dos vistas resumen con la MISMA `resumenDeLaSemana` (la semana y,
 *    en Mes, cada semana y el mes entero).
 *
 * ── ERROR ≠ VACÍO ──────────────────────────────────────────────────────────
 * Se llama a `fetchCalendarMonthOrThrow`, no a la variante tolerante: esa
 * devuelve un mes VÁLIDO PERO VACÍO cuando la consulta se cae, y entonces «se
 * cayó la base de datos» y «no tienes nada» serían el mismo píxel. Con la
 * variante que lanza, el fallo llega hasta aquí y se pinta como fallo (borde
 * rojo, motivo y reintento), nunca como un periodo en blanco.
 */

function mayuscula(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round(
    (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000,
  );
}

/**
 * El PMC de las fechas que se ven: lo real (con su TSS hecho) hasta hoy y la
 * previsión de lo puesto después. Un fallo es `error`, nunca un PMC vacío.
 */
async function leerForma(primero: string, ultimo: string, hoy: string): Promise<LecturaDeForma> {
  const athleteId = await currentAthleteIdOrNull();
  if (!athleteId) return { estado: "error" };
  try {
    const historico = Math.max(1, diasEntre(primero, hoy) + 1);
    const futuro = Math.max(0, diasEntre(hoy, ultimo));
    const pmc = await getPmcForecastForAthlete(athleteId, historico, futuro);
    if (pmc.estado === "error" && pmc.historical.length === 0) return { estado: "error" };
    const porDia = new Map<string, PuntoDeForma>();
    for (const p of [...pmc.historical, ...pmc.forecast]) porDia.set(p.date, p);
    return { estado: "ok", porDia };
  } catch (e) {
    console.error("[calendario] PMC", e);
    return { estado: "error" };
  }
}

/** Lee el calendario de un rango de semanas enteras y su PMC, sin que un fallo se confunda con vacío. */
async function leerRango(
  year: number,
  month: number,
  rango: { first: string; last: string },
  hoy: string,
): Promise<{ data: CalendarMonth | null; failure: string | null; forma: LecturaDeForma }> {
  const [mes, forma] = await Promise.all([
    fetchCalendarMonthOrThrow(year, month, rango).then(
      (d) => ({ ok: true as const, d }),
      (e: unknown) => ({ ok: false as const, e }),
    ),
    leerForma(rango.first, rango.last, hoy),
  ]);
  if (mes.ok) return { data: mes.d, failure: null, forma };
  return { data: null, failure: mes.e instanceof Error ? mes.e.message : String(mes.e), forma };
}

/** ¿Hay algo (entreno o actividad) en alguno de los días que cumplen `cuenta`? */
function hayAlgo(data: CalendarMonth, cuenta: (fecha: string) => boolean): boolean {
  return Array.from(data.days.values()).some(
    (d) => cuenta(d.date) && (d.assignments.length > 0 || d.loose_activities.length > 0),
  );
}

/**
 * Mes (o semana) sin nada que enseñar. Son DOS situaciones distintas que
 * durante mucho tiempo se contaron como una: a un atleta con el plan entero
 * montado —pero que arranca en septiembre— se le decía en agosto que su
 * entrenador no había programado nada. Si hay entrenos por delante se dice
 * CUÁNDO y se ofrece el salto a ese mes (o a esa semana), que además le ahorra
 * ir pinchando la flecha a ciegas.
 *
 * No va en lugar de los días: el periodo se sigue viendo entero, con el día
 * de hoy marcado. Sustituirlo por una tarjeta dejaba al atleta sin la
 * pantalla a la que había entrado. En la semana va en el sitio del volumen
 * (que vacío solo repetía «Sin sesiones»); en el mes, debajo de la rejilla.
 */
async function PlanVacio({
  periodo,
  ultimoDia,
  year,
  saltoA,
}: {
  /** «octubre» o «esta semana». */
  periodo: string;
  /** Último día del periodo visible: se busca el primer entreno POSTERIOR. */
  ultimoDia: string;
  year: number;
  saltoA: "mes" | "semana";
}) {
  const next = await fetchNextScheduledDate(ultimoDia);

  // Un fallo de consulta no es «tu coach aún no ha programado nada».
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido comprobar tus próximos entrenos" />;
  }

  const titulo = saltoA === "mes" ? `Sin entrenos en ${periodo}` : `Sin entrenos ${periodo}`;
  const nextIso = next.iso;
  // En la semana, la tarjeta compacta de la vista (21-dic-2026): hermana de
  // «La semana pasada» y, en el móvil, debajo de la tira (`AvisoDeSemana`).
  if (saltoA === "semana") {
    const [ny, nm, nd] = nextIso ? nextIso.split("-").map(Number) : [];
    return (
      <AvisoDeSemana
        icono={nextIso ? <CalendarCheck2 aria-hidden /> : <CalendarX2 aria-hidden />}
        titulo={titulo}
        texto={
          nextIso
            ? `Tu plan continúa el ${nd} de ${MONTH_NAMES[nm - 1]}${ny !== year ? ` de ${ny}` : ""}.`
            : "Tu coach aún no ha programado entrenos y no hay actividades."
        }
        accion={
          <Link href={nextIso ? hrefSemana(nextIso) : "/coach"} className={`pulsable ${styles.secondary}`}>
            {nextIso ? `Ir a la semana del ${fechaCorta(nextIso)}` : "Habla con tu entrenador"}
          </Link>
        }
      />
    );
  }
  if (!nextIso) {
    return (
      <EmptyState
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title={titulo}
        description={`Tu coach aún no ha programado entrenos para ${periodo} y no hay actividades.`}
        // Algo que hacer, como en el vacío de «Hoy» (21-dic-2026).
        action={
          <Link href="/coach" className={`pulsable ${styles.secondary}`}>
            Habla con tu entrenador
          </Link>
        }
      />
    );
  }

  const [ny, nm, nd] = nextIso.split("-").map(Number);
  return (
    <EmptyState
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title={titulo}
      description={`Tu plan continúa el ${nd} de ${MONTH_NAMES[nm - 1]}${ny !== year ? ` de ${ny}` : ""}.`}
      action={
        <Link
          href={saltoA === "mes" ? hrefMes(ny, nm) : hrefSemana(nextIso)}
          className={`pulsable ${styles.secondary}`}
        >
          {saltoA === "mes" ? `Ir a ${MONTH_NAMES[nm - 1]}` : `Ir a la semana del ${fechaCorta(nextIso)}`}
        </Link>
      }
    />
  );
}

/** El control Semana / Mes: enlaces, porque la vista la pinta el servidor. */
function SelectorDeVista({
  vista,
  semana,
  mes,
}: {
  vista: "semana" | "mes";
  /** Una fecha de la semana a la que lleva «Semana». */
  semana: string;
  /** El mes al que lleva «Mes». */
  mes: { year: number; month: number };
}) {
  return (
    <SelectorSegmentadoDeEnlaces
      etiqueta="Vista del calendario"
      valor={vista}
      className={styles.selectorVista}
      opciones={[
        { id: "semana", etiqueta: "Semana", href: hrefSemana(semana) },
        { id: "mes", etiqueta: "Mes", href: hrefMes(mes.year, mes.month) },
      ]}
    />
  );
}

/**
 * Las flechas: enlaces reales (cambian de verdad, con teclado, con menú
 * contextual y sin JS) de 44px, el suelo táctil. No hay botón «Hoy»: la
 * pestaña «Calendario» de la barra ya lleva a `/calendario` a secas, o sea a
 * la semana de hoy.
 *
 * Llevan su dirección (`PERIODO_*`): el título y el contenido del periodo se
 * cruzan con un paso corto hacia ese lado (`<CambioDeContenido>`), y la
 * pantalla no se mueve. En el móvil, lo mismo deslizando el contenido
 * (`<DeslizarPeriodo>`).
 */
function Flechas({
  etiqueta,
  anterior,
  siguiente,
}: {
  etiqueta: string;
  anterior: { href: string; label: string };
  siguiente: { href: string; label: string };
}) {
  return (
    <nav className={styles.monthNav} aria-label={etiqueta}>
      <Link
        href={anterior.href}
        transitionTypes={PERIODO_ANTERIOR}
        className={`pulsable vidrio-pastilla ${styles.navBtn}`}
        aria-label={anterior.label}
      >
        <ChevronLeft className="size-5" aria-hidden />
      </Link>
      <Link
        href={siguiente.href}
        transitionTypes={PERIODO_SIGUIENTE}
        className={`pulsable vidrio-pastilla ${styles.navBtn}`}
        aria-label={siguiente.label}
      >
        <ChevronRight className="size-5" aria-hidden />
      </Link>
    </nav>
  );
}

async function PantallaSemana({ lunes, todayIso }: { lunes: string; todayIso: string }) {
  const dias = diasDeLaSemana(lunes);
  const domingo = dias[6];
  const mes = mesDeLaSemana(lunes);
  const anterior = sumarDias(lunes, -7);
  const siguiente = sumarDias(lunes, 7);
  const lunesDeHoy = lunesDe(todayIso);
  const enCurso = lunes === lunesDeHoy;
  // En la semana en curso se lee también la anterior, en la MISMA consulta,
  // para «La semana pasada».
  const desde = enCurso ? anterior : lunes;
  // El tiempo, en paralelo con la semana: Open-Meteo no frena el calendario y
  // su fallo no lo rompe (`leerTiempoDeLaSemana` nunca lanza).
  const [{ data, failure, forma }, tiempo, reloj] = await Promise.all([
    leerRango(Number(lunes.slice(0, 4)), Number(lunes.slice(5, 7)), { first: desde, last: domingo }, todayIso),
    leerTiempoDeLaSemana(dias),
    // El interruptor del reloj automático: sin alta de OAuth no lee nada.
    leerEstadoDelReloj(),
  ]);
  const resumen = data ? resumenDeLaSemana(dias, data.days, todayIso, forma) : null;
  const semanaPasada =
    data && enCurso
      ? cumplidoPorDeporte(resumenDeLaSemana(diasDeLaSemana(anterior), data.days, todayIso, forma))
      : null;
  const otroAno = mes.year !== Number(todayIso.slice(0, 4));
  // El titular: la semana por su nombre si es la de hoy o una de al lado;
  // si no, su número (y el rango arriba, sin repetirlo).
  const titular =
    enCurso ? "Tu semana"
    : anterior === lunesDeHoy ? "La semana que viene"
    : siguiente === lunesDeHoy ? "La semana pasada"
    : null;
  const rango = `${rangoCorto(lunes, domingo)}${otroAno ? ` de ${mes.year}` : ""}`;

  return (
    <>
      <header className={`cabecera-marca ${styles.head}`}>
        {/* El título y el contenido del periodo, cada uno su pareja (ver
            `<CambioDeContenido>`): con el mismo nombre en Semana y Mes, el
            cambio de vista también se funde en vez de saltar. */}
        <CambioDeContenido clave={`semana-${lunes}`} nombre="periodo-titulo">
          <div className={styles.headText}>
            <p className={styles.antetitulo}>
              {titular ? `Semana ${resumen?.numero ?? semanaIso(lunes)} · ${rango}` : rango}
            </p>
            <h1 className={styles.h1}>{titular ?? `Semana ${resumen?.numero ?? semanaIso(lunes)}`}</h1>
          </div>
        </CambioDeContenido>
        <Flechas
          etiqueta="Cambiar de semana"
          anterior={{ href: hrefSemana(anterior), label: `Semana anterior: la del ${fechaCorta(anterior)}` }}
          siguiente={{ href: hrefSemana(siguiente), label: `Semana siguiente: la del ${fechaCorta(siguiente)}` }}
        />
      </header>
      <SelectorDeVista vista="semana" semana={lunes} mes={mes} />

      <CambioDeContenido clave={`semana-${lunes}`} nombre="periodo-contenido">
        <DeslizarPeriodo anterior={hrefSemana(anterior)} siguiente={hrefSemana(siguiente)}>
          {data == null || resumen == null ? (
            <CalendarLoadError
              detail={failure ?? undefined}
              monthLabel={`la semana del ${fechaCorta(lunes)}`}
            />
          ) : (
            <>
              <VistaSemana
                dias={dias}
                days={data.days}
                todayIso={todayIso}
                relojAutomatico={reloj.automatico}
                resumen={resumen}
                semanaPasada={semanaPasada}
                tiempo={tiempo.estado === "ok" ? tiempo.porDia : undefined}
                vacio={
                  hayAlgo(data, (d) => d >= lunes && d <= domingo) ? null : (
                    <PlanVacio periodo="esta semana" ultimoDia={domingo} year={mes.year} saltoA="semana" />
                  )
                }
              />
              <PieDelTiempoDeLaSemana t={tiempo} />
            </>
          )}
        </DeslizarPeriodo>
      </CambioDeContenido>
    </>
  );
}

async function PantallaMes({
  year,
  month,
  todayIso,
}: {
  year: number;
  month: number;
  todayIso: string;
}) {
  const { rows } = buildMonthGrid(year, month);
  const monthPrefix = `${year}-${pad2(month)}`;
  // Las semanas que se pintan (las que tocan el mes), y su rango entero.
  const semanas = rows.filter((row) => row.some((d) => d.startsWith(monthPrefix)));
  const rango = { first: semanas[0][0], last: semanas[semanas.length - 1][6] };
  const monthLabel = `${MONTH_NAMES[month - 1]} de ${year}`;
  const { data, failure, forma } = await leerRango(year, month, rango, todayIso);
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

  return (
    <>
      <header className={`cabecera-marca ${styles.head}`}>
        <CambioDeContenido clave={`mes-${monthPrefix}`} nombre="periodo-titulo">
          <div className={styles.headText}>
            {/* El año arriba y el mes de titular, con mayúscula. */}
            <p className={styles.antetitulo}>{year}</p>
            <h1 className={styles.h1}>{mayuscula(MONTH_NAMES[month - 1])}</h1>
          </div>
        </CambioDeContenido>
        <Flechas
          etiqueta="Cambiar de mes"
          anterior={{ href: hrefMes(prev.year, prev.month), label: `Mes anterior: ${MONTH_NAMES[prev.month - 1]}` }}
          siguiente={{ href: hrefMes(next.year, next.month), label: `Mes siguiente: ${MONTH_NAMES[next.month - 1]}` }}
        />
      </header>
      <SelectorDeVista vista="mes" semana={semanaDelMes(year, month, todayIso)} mes={{ year, month }} />

      <CambioDeContenido clave={`mes-${monthPrefix}`} nombre="periodo-contenido">
        <DeslizarPeriodo anterior={hrefMes(prev.year, prev.month)} siguiente={hrefMes(next.year, next.month)}>
          {data == null ? (
            <CalendarLoadError detail={failure ?? undefined} monthLabel={monthLabel} />
          ) : (
            <>
              <Mes
                rows={semanas}
                monthPrefix={monthPrefix}
                days={data.days}
                todayIso={todayIso}
                forma={forma}
              />
              {/* «Vacío» habla del MES: lo de los días de los meses de al lado no cuenta. */}
              {!hayAlgo(data, (d) => d.startsWith(monthPrefix)) && (
                <div className={styles.note}>
                  <PlanVacio
                    periodo={MONTH_NAMES[month - 1]}
                    ultimoDia={monthRange(year, month).last}
                    year={year}
                    saltoA="mes"
                  />
                </div>
              )}
            </>
          )}
        </DeslizarPeriodo>
      </CambioDeContenido>
    </>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; sem?: string; ym?: string }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const vista = vistaDelCalendario(params, todayIso);

  return (
    /* `<Page className={styles.screen}>` y no un `<Page>` con el div dentro:
       envolverlo dejaría el `padding` de las dos cajas sumándose (12 + 16 a
       los lados en móvil). Es el «error típico» que `PRIMITIVAS.md` §2 avisa:
       se SUSTITUYE el envoltorio, no se envuelve. `.screen` conserva la
       columna flex y su relleno de móvil, clavado en la media query del final
       de su fichero. */
    <Pantalla entrada="escalonada">
      <Cielo>
        <Page className={styles.screen}>
          <EntradaEscalonada className="contents">
            {vista.vista === "semana" ? (
              <PantallaSemana lunes={vista.lunes} todayIso={todayIso} />
            ) : (
              <PantallaMes year={vista.year} month={vista.month} todayIso={todayIso} />
            )}
          </EntradaEscalonada>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

export const metadata: Metadata = { title: "Calendario" };

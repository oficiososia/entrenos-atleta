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
import type { LecturaDeForma, PuntoDeForma } from "@/lib/athlete/semana-del-calendario";
import { getPmcForecastForAthlete } from "@/lib/actividades/cached-queries";
import { currentAthleteIdOrNull } from "@/lib/auth";
import { CalendarLoadError } from "@/components/calendario/calendar-load-error";
import { Legend } from "@/components/calendario/legend";
import { Semanas } from "@/components/calendario/semanas";
import {
  MONTH_NAMES,
  nextYm,
  pad2,
  prevYm,
} from "@/components/calendario/labels";
import { EmptyState } from "@/components/ui/empty-state";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { Page } from "@/components/layout/layouts";
import styles from "@/components/calendario/calendario.module.css";

/**
 * Pantalla «Calendario» — EN SEMANAS, con el formato del calendario del
 * atleta de entrenos-online: filas = semanas, con la columna «Semana»
 * (CTL · ATL · TSB y planificado / hecho por deporte) y los siete días con la
 * ficha de cada entreno. La maqueta (lista de semanas plegables en el móvil,
 * fila de ocho columnas desde 1024 px) vive en `components/calendario/semanas.tsx`.
 *
 * ── QUÉ SE LEE ─────────────────────────────────────────────────────────────
 *  · El mes se pide con el rango de sus semanas ENTERAS (del lunes de la
 *    primera al domingo de la última): una semana a caballo entre dos meses
 *    se resume entera, no a medias.
 *  · El PMC (real hasta hoy + la previsión de lo puesto) da el TSS hecho de
 *    cada día y la forma del domingo. Si no se puede leer, el resumen dice «—»
 *    en esas cifras; el resto de la pantalla no depende de él.
 *
 * ── ERROR ≠ VACÍO ──────────────────────────────────────────────────────────
 * Se llama a `fetchCalendarMonthOrThrow`, no a la variante tolerante: esa
 * devuelve un mes VÁLIDO PERO VACÍO cuando la consulta se cae, y entonces «se
 * cayó la base de datos» y «no tienes nada» serían el mismo píxel. Con la
 * variante que lanza, el fallo llega hasta aquí y se pinta como fallo (borde
 * rojo, motivo y reintento), nunca como un mes en blanco.
 */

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

function parseYm(input: string | undefined): { year: number; month: number } {
  const now = new Date();
  if (!input) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const m = /^(\d{4})-(\d{2})$/.exec(input);
  if (!m) return { year: now.getFullYear(), month: now.getMonth() + 1 };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || mo < 1 || mo > 12) {
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  return { year: y, month: mo };
}

/**
 * Mes sin nada que enseñar. Son DOS situaciones distintas que durante mucho
 * tiempo se contaron como una: a un atleta con el plan entero montado —pero
 * que arranca en septiembre— se le decía en agosto que su entrenador no había
 * programado nada. Si hay entrenos por delante se dice CUÁNDO y se ofrece el
 * salto a ese mes, que además le ahorra ir pinchando la flecha a ciegas.
 *
 * Va DEBAJO de la rejilla, no en su lugar: el mes se sigue viendo entero, con
 * el día de hoy marcado. Sustituirlo por una tarjeta dejaba al atleta sin la
 * pantalla a la que había entrado.
 */
async function EmptyMonth({ year, month }: { year: number; month: number }) {
  // Último día real del mes visible: buscamos el primer entreno POSTERIOR.
  const next = await fetchNextScheduledDate(monthRange(year, month).last);

  // Un fallo de consulta no es «tu coach aún no ha programado nada».
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido comprobar tus próximos entrenos" />;
  }

  const nextIso = next.iso;
  if (!nextIso) {
    return (
      <EmptyState
        icon={<CalendarX2 className="size-6" aria-hidden />}
        title={`Sin entrenos en ${MONTH_NAMES[month - 1]}`}
        description="Tu coach aún no ha programado entrenos para este mes y no hay actividades sincronizadas."
      />
    );
  }

  const [ny, nm, nd] = nextIso.split("-").map(Number);
  return (
    <EmptyState
      icon={<CalendarCheck2 className="size-6" aria-hidden />}
      title={`Sin entrenos en ${MONTH_NAMES[month - 1]}`}
      description={`Tu plan continúa el ${nd} de ${MONTH_NAMES[nm - 1]}${ny !== year ? ` de ${ny}` : ""}. Este mes no tienes nada programado.`}
      action={
        <Link
          href={`/calendario?ym=${nextIso.slice(0, 7)}`}
          className={styles.secondary}
        >
          Ir a {MONTH_NAMES[nm - 1]}
        </Link>
      }
    />
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ ym?: string }>;
}) {
  const params = await searchParams;
  const { year, month } = parseYm(params.ym);
  const { rows } = buildMonthGrid(year, month);
  const monthPrefix = `${year}-${pad2(month)}`;
  // Las semanas que se pintan (las que tocan el mes), y su rango entero.
  const semanas = rows.filter((row) => row.some((d) => d.startsWith(monthPrefix)));
  const rango = { first: semanas[0][0], last: semanas[semanas.length - 1][6] };
  const monthLabel = `${MONTH_NAMES[month - 1]} de ${year}`;

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  let data: CalendarMonth | null = null;
  let failure: string | null = null;
  const [mes, forma] = await Promise.all([
    fetchCalendarMonthOrThrow(year, month, rango).then(
      (d) => ({ ok: true as const, d }),
      (e: unknown) => ({ ok: false as const, e }),
    ),
    leerForma(rango.first, rango.last, todayIso),
  ]);
  if (mes.ok) data = mes.d;
  else failure = mes.e instanceof Error ? mes.e.message : String(mes.e);

  // «Vacío» habla del MES: lo de los días de los meses de al lado no cuenta.
  const monthHasAny =
    data != null &&
    Array.from(data.days.values()).some(
      (d) =>
        d.date.startsWith(monthPrefix) &&
        (d.assignments.length > 0 || d.loose_activities.length > 0),
    );

  return (
    /* `<Page className={styles.screen}>` y no un `<Page>` con el div dentro:
       envolverlo dejaría el `padding` de las dos cajas sumándose (12 + 16 a
       los lados en móvil) y la captura de 390px ya no sería la de la línea
       base. Es el «error típico» que `PRIMITIVAS.md` §2 avisa: se SUSTITUYE el
       envoltorio, no se envuelve. `.screen` conserva la columna flex y su
       relleno de móvil, clavado en la media query del final de su fichero. */
    <Page className={styles.screen}>
      <header className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.kicker}>Calendario</span>
          <h1 className={styles.h1}>
            {MONTH_NAMES[month - 1]} <span className={styles.year}>{year}</span>
          </h1>
        </div>
        {/* Las flechas del prototipo son `<span>` sin `onClick`. Aquí son
            enlaces a `/calendario?ym=…`: cambian de mes de verdad, funcionan
            con teclado y sin JS, y miden 44px en vez de los 36 del diseño. */}
        <nav className={styles.monthNav} aria-label="Cambiar de mes">
          <Link
            href={`/calendario?ym=${prevYm(year, month)}`}
            className={styles.navBtn}
            aria-label={`Mes anterior: ${MONTH_NAMES[(month + 10) % 12]}`}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
          {/* Aquí había un botón «Hoy». No está en el diseño y además SOBRA:
              la pestaña «Calendario» de la barra inferior ya apunta a
              `/calendario` sin `ym`, o sea al mes en curso. Un segundo control
              para lo mismo solo servía para robarle ancho al título, que en
              «septiembre 2026» ya se parte en dos líneas. */}
          <Link
            href={`/calendario?ym=${nextYm(year, month)}`}
            className={styles.navBtn}
            aria-label={`Mes siguiente: ${MONTH_NAMES[month % 12]}`}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </nav>
      </header>

      {data == null ? (
        <CalendarLoadError
          detail={failure ?? undefined}
          monthLabel={monthLabel}
        />
      ) : (
        <>
          <Semanas
            rows={semanas}
            monthPrefix={monthPrefix}
            days={data.days}
            todayIso={todayIso}
            forma={forma}
          />
          {!monthHasAny && (
            <div className={styles.note}>
              <EmptyMonth year={year} month={month} />
            </div>
          )}
          <Legend />
        </>
      )}
    </Page>
  );
}

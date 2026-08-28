import Link from "next/link";
import type { CSSProperties } from "react";

import type {
  CalendarComplianceKind,
  CalendarDay,
} from "@/lib/athlete/calendar";

import { COMPLIANCE_PRIORITY, COMPLIANCE_SWATCH } from "./compliance";
import { MONTH_NAMES, WEEKDAYS } from "./labels";
import styles from "./calendario.module.css";

/**
 * Rejilla del mes — pantalla `cal` del diseño, variante `agenda`.
 *
 * Es PRESENTACIÓN PURA: recibe las filas que arma `buildMonthGrid` y el mapa
 * de días que devuelve `fetchCalendarMonth`, y no calcula nada que no sea
 * cómo pintarlo. Ni una regla de cumplimiento, ni un total, ni una fecha.
 *
 * Lo que dibuja cada celda, en el orden del prototipo:
 *   · borde lateral de 2px teñido con el estado DOMINANTE del día,
 *   · el número del día arriba a la izquierda,
 *   · una barra horizontal de 4px por sesión con su color de estado.
 *
 * Las sesiones que no caben se cuentan en un «+N» junto al número, en vez de
 * empujar la celda: la captura del entrenador mostraba justo eso —«1h», «52»,
 * «4h 0min» cortados por abajo— porque la celda pintaba contenido sin techo.
 *
 * ── LO QUE CAMBIA EN ESCRITORIO: CASI NADA, Y ES A PROPÓSITO ───────────────
 * La celda de ≥1024px es la MISMA celda: 56px de alto, número de 11px y
 * barras anónimas de 4px. Lo único que cambia con el ancho es que se enciende
 * la CUARTA barra (`BARRAS_ESCRITORIO`) y que el hueco de la rejilla pasa de
 * 3 a 6px.
 *
 * Hubo una versión anterior que hacía mucho más: la barra se convertía en una
 * ficha de 18px con el NOMBRE del entreno dentro, raíl de color y tinte al
 * 14%, y la celda subía a 96px para que cupieran tres. Se revirtió entera el
 * 27-ago. El motivo está escrito en el §2 bis del contrato y este fue el caso
 * que lo destapó: un elemento que nace en `lg:` y que en el teléfono no
 * existe —a 834px la celda seguía siendo la barra anónima— no es la misma app
 * más ancha, es otra celda. Y de paso traicionaba la densidad: 96px de alto
 * para 50 de contenido.
 *
 * `CalendarAssignment.title` vuelve, por tanto, a no usarse aquí. No es un
 * dato tirado: es un dato que se lee entrando en el día
 * (`/calendario/dia/YYYY-MM-DD`), exactamente igual que en el móvil.
 */

/** Marca pintable dentro de una celda. `loose` no es un estado del modelo:
 *  es una actividad de Strava sin emparejar, y se dibuja rayada. */
interface Mark {
  key: string;
  kind: CalendarComplianceKind | "loose";
}

/** Cuántas barras caben en una celda de 56px a 390px de ancho de ventana. */
const BARRAS_MOVIL = 3;

/**
 * Cuántas barras se pintan a partir de 1024px, y de dónde sale el 4.
 *
 * No es una estimación: es lo que hay en la base de datos. Contadas TODAS las
 * asignaciones agrupadas por microciclo y día, ningún día del histórico entero
 * pasa de DOS sesiones prescritas — 1.556 días con una, 584 con dos, cero con
 * tres. Y contadas las actividades de Strava por atleta y día, 63 días tienen
 * una, 10 tienen dos y UN solo día tiene tres.
 *
 * O sea que el techo real de un día es dos entrenos más lo que Strava no haya
 * conseguido emparejar. Cuatro barras cubren cualquier día que exista hoy con
 * margen, y el «+N» se queda vivo para el caso patológico en vez de
 * desaparecer.
 *
 * Y cuatro CABEN sin mover la celda, que es lo que permite que la altura siga
 * siendo la misma que en móvil: 4px de relleno + 17 de la línea del número
 * + 3 de hueco + 22 de las cuatro barras (4·4 + 3·2) + 4 de relleno = 50px,
 * dentro de los 56 del `grid-auto-rows`. La razón de no pintarlas también en
 * el móvil no es la altura sino el ANCHO: a 390px la celda mide 47px y cuatro
 * rayas ahí dentro se leen como una trama, no como cuatro cosas.
 */
const BARRAS_ESCRITORIO = 4;

function isoDayNum(date: string): number {
  return Number(date.slice(8, 10));
}

function dominant(marks: Mark[]): CalendarComplianceKind | null {
  let best: CalendarComplianceKind | null = null;
  for (const m of marks) {
    const kind = m.kind === "loose" ? "unplanned" : m.kind;
    if (best === null || COMPLIANCE_PRIORITY[kind] > COMPLIANCE_PRIORITY[best]) {
      best = kind;
    }
  }
  return best;
}

/**
 * Etiqueta accesible de la celda. El número suelto («14») no dice nada al
 * lector de pantalla: aquí se lee la fecha completa y el recuento por estado,
 * que es exactamente la información que las barras dan a la vista.
 */
function cellLabel(date: string, day: CalendarDay | undefined): string {
  const n = isoDayNum(date);
  const monthName = MONTH_NAMES[Number(date.slice(5, 7)) - 1];
  const head = `${n} de ${monthName}`;
  const assignments = day?.assignments ?? [];
  const loose = day?.loose_activities ?? [];

  if (assignments.length === 0 && loose.length === 0) {
    return `${head} · sin entrenos`;
  }

  const parts: string[] = [];
  if (assignments.length > 0) {
    const byKind = new Map<CalendarComplianceKind, number>();
    for (const a of assignments) {
      byKind.set(a.compliance, (byKind.get(a.compliance) ?? 0) + 1);
    }
    // «Pendiente (6)» y no «6 pendientes»: los nombres de estado no pluralizan
    // igual («fuera de rango» no lleva ‑s) y el paréntesis los deja intactos.
    const detail = Array.from(byKind.entries())
      .map(([kind, n2]) => `${COMPLIANCE_SWATCH[kind].label} (${n2})`)
      .join(", ");
    parts.push(
      `${assignments.length} ${assignments.length === 1 ? "entreno" : "entrenos"}: ${detail}`,
    );
  }
  if (loose.length > 0) {
    parts.push(
      loose.length === 1
        ? "1 actividad de Strava sin emparejar"
        : `${loose.length} actividades de Strava sin emparejar`,
    );
  }
  return `${head} · ${parts.join(" · ")}`;
}

/**
 * Las marcas del día. Se pintan hasta `BARRAS_ESCRITORIO`; las que pasan de
 * `BARRAS_MOVIL` salen marcadas con `.barExtra`, que las apaga con
 * `display: none` por debajo de 1024px.
 *
 * Por qué así y no cortando la lista en el servidor: el corte tendría que
 * saber el ancho de la ventana, y este rediseño no tiene ni un
 * `useMediaQuery` — un componente que decide su maqueta en JS pinta primero la
 * variante equivocada y parpadea al hidratar. Lo que sí se puede es pintar las
 * cuatro y dejar que el navegador, que es quien sabe el ancho, apague la
 * cuarta. El coste es un `<span>` vacío de más en la peor celda del mes.
 */
function Bars({ marks }: { marks: Mark[] }) {
  return (
    <span className={styles.bars}>
      {marks.slice(0, BARRAS_ESCRITORIO).map((m, i) => {
        const extra = i >= BARRAS_MOVIL ? ` ${styles.barExtra}` : "";
        const clase =
          m.kind === "loose"
            ? `${styles.bar} ${styles.barLoose}${extra}`
            : `${styles.bar}${extra}`;
        return (
          // La barra es una marca ANÓNIMA de color a los tres anchos: lo que
          // dice es «aquí hay algo y está en este estado», y el estado lo
          // dice el color. El nombre del entreno NO entra aquí ni siquiera en
          // escritorio (ver la cabecera del fichero). `aria-hidden` porque el
          // nombre accesible de la celda ya lo pone su `aria-label`, que
          // cuenta las sesiones por estado — que es exactamente la
          // información que estas barras dan a la vista.
          <span
            key={m.key}
            className={clase}
            style={
              m.kind === "loose"
                ? undefined
                : ({
                    "--bar-color": COMPLIANCE_SWATCH[m.kind].color,
                  } as CSSProperties)
            }
            aria-hidden
          />
        );
      })}
    </span>
  );
}

function DayCell({
  date,
  day,
  inMonth,
  isToday,
}: {
  date: string;
  day: CalendarDay | undefined;
  inMonth: boolean;
  isToday: boolean;
}) {
  const n = isoDayNum(date);

  // Fuera del mes: el prototipo les da un `onOpen` vacío, o sea que no son
  // controles. Aquí tampoco: un `<span>` no ocupa foco ni exige suelo táctil.
  if (!inMonth) {
    return (
      <span className={`${styles.cell} ${styles.cellOut}`} aria-hidden>
        <span className={styles.cellHead}>
          <span className={`${styles.num} ${styles.numOut}`}>{n}</span>
        </span>
      </span>
    );
  }

  const assignments = day?.assignments ?? [];
  const loose = day?.loose_activities ?? [];
  const marks: Mark[] = [
    ...assignments.map((a): Mark => ({ key: a.id, kind: a.compliance })),
    ...loose.map((a): Mark => ({ key: `s${a.id}`, kind: "loose" })),
  ];
  const dom = dominant(marks);
  // DOS cuentas de lo que no cabe, no una. El techo de la celda es distinto en
  // móvil (3) y en escritorio (4), y el número tiene que salir del servidor
  // porque va dentro del HTML: se pintan los dos chips y el CSS enseña el que
  // toca. Restar mal aquí es la clase de fallo que nadie ve hasta que un día
  // tiene cinco marcas.
  const ocultasMovil = Math.max(0, marks.length - BARRAS_MOVIL);
  const ocultasEscritorio = Math.max(0, marks.length - BARRAS_ESCRITORIO);

  const style: CSSProperties = dom
    ? ({ "--cell-side": COMPLIANCE_SWATCH[dom].side } as CSSProperties)
    : {};

  return (
    <Link
      href={`/calendario/dia/${date}`}
      className={`${styles.cell}${isToday ? ` ${styles.cellToday}` : ""}`}
      style={style}
      aria-label={cellLabel(date, day)}
      aria-current={isToday ? "date" : undefined}
    >
      <span className={styles.cellHead}>
        <span className={`${styles.num}${isToday ? ` ${styles.numToday}` : ""}`}>
          {n}
        </span>
        {ocultasMovil > 0 && (
          <span className={`${styles.more} ${styles.moreMovil}`} aria-hidden>
            +{ocultasMovil}
          </span>
        )}
        {ocultasEscritorio > 0 && (
          <span
            className={`${styles.more} ${styles.moreEscritorio}`}
            aria-hidden
          >
            +{ocultasEscritorio}
          </span>
        )}
      </span>
      {marks.length > 0 && <Bars marks={marks} />}
    </Link>
  );
}

export function MonthGrid({
  rows,
  monthPrefix,
  days,
  todayIso,
}: {
  /** Filas de 7 fechas ISO tal cual las devuelve `buildMonthGrid`. */
  rows: string[][];
  /** `YYYY-MM` del mes que se está viendo. */
  monthPrefix: string;
  days: Map<string, CalendarDay>;
  todayIso: string;
}) {
  // `buildMonthGrid` devuelve SIEMPRE 6 filas. Cuando la última cae entera
  // fuera del mes (pasa en casi la mitad de los meses) es una banda de 56px de
  // celdas apagadas que no dice nada. Se recorta al pintar; el cálculo no se
  // toca.
  const visible = rows.filter((row) =>
    row.some((date) => date.startsWith(monthPrefix)),
  );

  return (
    <div className={styles.monthWrap}>
      <div className={styles.monthScroll}>
        <div className={styles.month}>
          {WEEKDAYS.map((w) => (
            <span key={w} className={styles.wd}>
              {w}
            </span>
          ))}
          {visible.flatMap((row) =>
            row.map((date) => (
              <DayCell
                key={date}
                date={date}
                day={days.get(date)}
                inMonth={date.startsWith(monthPrefix)}
                isToday={date === todayIso}
              />
            )),
          )}
        </div>
      </div>
    </div>
  );
}

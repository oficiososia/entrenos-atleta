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
 *   · una barra horizontal de 4px por sesión (máx. 3) con su color de estado.
 *
 * Las sesiones que no caben se cuentan en un «+N» junto al número, en vez de
 * empujar la celda: la captura del entrenador mostraba justo eso —«1h», «52»,
 * «4h 0min» cortados por abajo— porque la celda pintaba contenido sin techo.
 */

/** Marca pintable dentro de una celda. `loose` no es un estado del modelo:
 *  es una actividad de Strava sin emparejar, y se dibuja rayada. */
type Mark =
  | { key: string; kind: CalendarComplianceKind }
  | { key: string; kind: "loose" };

/** Cuántas barras caben en una celda de 56px sin empujarla. */
const MAX_BARS = 3;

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

function Bars({ marks }: { marks: Mark[] }) {
  const shown = marks.slice(0, MAX_BARS);
  return (
    <span className={styles.bars}>
      {shown.map((m) =>
        m.kind === "loose" ? (
          <span key={m.key} className={styles.barLoose} aria-hidden />
        ) : (
          <span
            key={m.key}
            className={styles.bar}
            style={
              { "--bar-color": COMPLIANCE_SWATCH[m.kind].color } as CSSProperties
            }
            aria-hidden
          />
        ),
      )}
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
    ...assignments.map((a) => ({ key: a.id, kind: a.compliance }) as Mark),
    ...loose.map((a) => ({ key: `s${a.id}`, kind: "loose" }) as Mark),
  ];
  const dom = dominant(marks);
  const hidden = Math.max(0, marks.length - MAX_BARS);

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
        {hidden > 0 && (
          <span className={styles.more} aria-hidden>
            +{hidden}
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

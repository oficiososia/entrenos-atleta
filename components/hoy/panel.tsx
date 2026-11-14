import "server-only";

import Link from "next/link";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { ChevronRight } from "lucide-react";

import { eventCountdownLabel, dayNum, monthName, weekdayIndex, WEEKDAY_SHORT } from "@/lib/athlete/agenda";
import type { GoalEvent } from "@/lib/athlete/goal-events";
import type { CifraDeForma, FormaConTendencia } from "@/lib/athlete/panel-de-hoy";
import { Badge } from "@/components/ui/badge";
import { CifraClave, CifrasClave } from "@/components/ui/cifra-clave";
import { cn } from "@/lib/utils";

import { CabezaDeSeccion } from "./cabeza-de-seccion";
import styles from "./hoy.module.css";

/**
 * EL PANEL de «Hoy», la mitad que se lee (29-oct-2026): «Tu forma» y «Tu
 * próxima carrera». «Esta semana» tiene selector y vive aparte, en
 * `panel-semana.tsx` (cliente). Las cifras llegan hechas de
 * `lib/athlete/panel-de-hoy.ts`; aquí solo se pintan.
 *
 * Amanecer (2-nov-2026): cada sección es una tarjeta de vidrio con su rótulo
 * dentro, como el resto de «Hoy».
 *
 * Sin leyendas ni textos explicativos: CTL · ATL · TSB con los MISMOS nombres
 * que la PMC completa y la columna «Semana» del calendario.
 */

/* ─────────────────────────────────────────────────────────────  Tu forma */

/** «+3» · «−4» · «0»: el TSB lleva signo, como en la PMC. */
function conSigno(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return "0";
}

/** «↑ 5 en 7 días»: la tendencia, sin color (subir no es bueno ni malo en las tres). */
function Tendencia({ c }: { c: CifraDeForma }) {
  if (c.delta == null) return null;
  const flecha = c.delta > 0 ? "↑" : c.delta < 0 ? "↓" : "=";
  const dicho =
    c.delta === 0
      ? "igual que hace 7 días"
      : `${c.delta > 0 ? "sube" : "baja"} ${Math.abs(c.delta)} en 7 días`;
  return (
    <span className={styles.tendencia}>
      {/* `aria-label` en un span sin rol está prohibido (axe, N-15): el texto para el lector va aparte. */}
      <span className="sr-only">{dicho}</span>
      <span aria-hidden>
        {flecha}
        {c.delta !== 0 ? ` ${Math.abs(c.delta)}` : ""} en 7 días
      </span>
    </span>
  );
}

export function TuForma({ lectura }: { lectura: { estado: "ok"; forma: FormaConTendencia | null } | { estado: "error" } }) {
  if (lectura.estado === "ok" && !lectura.forma) return null;
  return (
    <section aria-labelledby="hoy-forma" className={cn("vidrio", styles.tarjeta, styles.forma)}>
      <CabezaDeSeccion
        id="hoy-forma"
        titulo="Tu forma"
        ayuda="forma"
        // La carga vive en Analítica, su primera tarjeta (plan de intuitividad, P3).
        enlace={{ href: "/analitica#carga", texto: "Ver la carga" }}
      />
      {lectura.estado === "error" ? (
        <p role="alert" className={styles.panelFallo}>
          No se ha podido leer tu carga.
        </p>
      ) : (
        <CifrasClave aria-label="Tu forma hoy" sinMarco>
          <CifraClave etiqueta="CTL" valor={String(lectura.forma!.ctl.valor)} detalle={<Tendencia c={lectura.forma!.ctl} />} />
          <CifraClave etiqueta="ATL" valor={String(lectura.forma!.atl.valor)} detalle={<Tendencia c={lectura.forma!.atl} />} />
          <CifraClave etiqueta="TSB" valor={conSigno(lectura.forma!.tsb.valor)} detalle={<Tendencia c={lectura.forma!.tsb} />} />
        </CifrasClave>
      )}
    </section>
  );
}

/* ────────────────────────────────────────────────────  Tu próxima carrera */

/** «dom 15 mar». */
function fechaCorta(iso: string): string {
  return `${WEEKDAY_SHORT[weekdayIndex(iso)].toLowerCase()} ${dayNum(iso)} ${monthName(iso)}`;
}

export function TuProximaCarrera({
  siguiente,
  proximas,
  hoy,
}: {
  siguiente: GoalEvent | null;
  proximas: number;
  hoy: string;
}) {
  if (!siguiente) {
    return (
      <section aria-labelledby="hoy-carrera">
        <p className={styles.sinCarrera}>
          <span id="hoy-carrera">Sin carrera apuntada</span>
          <span aria-hidden>·</span>
          {/* Con el alta ya abierta (plan de intuitividad, P4). */}
          <Link href="/objetivos?nuevo=1" transitionTypes={IR_AL_DETALLE} className={`pulsable ${styles.sinCarreraEnlace}`}>
            Añadir
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </p>
      </section>
    );
  }
  const lugar = siguiente.carrera?.lugar ?? null;
  return (
    <section aria-labelledby="hoy-carrera" className={cn("vidrio", styles.tarjeta)}>
      <CabezaDeSeccion
        id="hoy-carrera"
        titulo="Tu próxima carrera"
        enlace={{ href: "/objetivos", texto: `Próximos (${proximas})` }}
      />
      <Link href="/objetivos" transitionTypes={IR_AL_DETALLE} className={`pulsable ${styles.carrera}`}>
        <span className={styles.carreraCuenta}>{eventCountdownLabel(siguiente.event_date, hoy)}</span>
        <span className={styles.carreraFila}>
          <span className={styles.carreraNombre}>{siguiente.name}</span>
          <Badge tone="default">{siguiente.priority}</Badge>
        </span>
        <span className={styles.carreraMeta}>{[fechaCorta(siguiente.event_date), lugar].filter(Boolean).join(" · ")}</span>
      </Link>
    </section>
  );
}

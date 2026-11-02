import "server-only";

import Link from "next/link";

import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import {
  dayNum,
  monthName,
  parseIso,
  weekdayLongFromIso,
} from "@/lib/athlete/agenda";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

import styles from "./hoy.module.css";

/**
 * Semana sin entrenos. Son DOS situaciones distintas y durante mucho tiempo se
 * contaron como una sola: «tu coach no te ha asignado nada» se le mostraba
 * también al atleta que tiene el plan entero montado y solo espera a que
 * arranque. A quien tiene un Ironman con 38 semanas generadas, decirle que su
 * entrenador no ha hecho nada no es un matiz: es lo contrario de la verdad.
 *
 * Forma (revisión de diseño, 28-oct): una fila a la izquierda —qué día empieza
 * (20/700), cuánto falta (fg-subtle) y «Ver el plan» como terciario—. Hasta
 * entonces era la tarjeta centrada con icono y dos frases (`EmptyState`), que
 * decía lo mismo con el triple de caja.
 */
export async function HoyEmpty({ todayIso }: { todayIso: string }) {
  const next = await fetchNextScheduledDate(todayIso);

  // Si no se pudo mirar lo que viene, no se puede decir que no viene nada.
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido cargar tus entrenos" />;
  }

  const nextIso = next.iso;
  if (!nextIso) {
    return (
      <section data-tour="hoy-entreno" className={`vidrio ${styles.vacio}`}>
        <h2 className={styles.vacioTitulo}>Aún no tienes entrenos</h2>
      </section>
    );
  }

  const days = Math.round(
    (parseIso(nextIso).getTime() - parseIso(todayIso).getTime()) / 86_400_000,
  );
  const weeks = Math.floor(days / 7);
  const cuando =
    days <= 1
      ? "Mañana"
      : days < 7
        ? `En ${days} días`
        : weeks === 1
          ? "En 1 semana"
          : `En ${weeks} semanas`;

  return (
    <section data-tour="hoy-entreno" className={`vidrio ${styles.vacio}`}>
      <h2 className={styles.vacioTitulo}>
        Tu plan empieza el {weekdayLongFromIso(nextIso)} {dayNum(nextIso)} de {monthName(nextIso)}
      </h2>
      <p className={styles.vacioCuando}>{cuando}</p>
      <Link
        href={`/calendario?ym=${nextIso.slice(0, 7)}`}
        className={`pulsable ${styles.vacioEnlace}`}
      >
        Ver el plan
      </Link>
    </section>
  );
}

import "server-only";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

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
export async function HoyEmpty({ todayIso, rango }: { todayIso: string; rango: string }) {
  const next = await fetchNextScheduledDate(todayIso);

  // Si no se pudo mirar lo que viene, no se puede decir que no viene nada.
  if (!next.ok) {
    return <LecturaFallida titulo="No hemos podido cargar tus entrenos" />;
  }

  return <VacioDeHoy nextIso={next.iso} todayIso={todayIso} rango={rango} />;
}

/**
 * La vista del vacío, sin lecturas (la usan `HoyEmpty` y las pruebas).
 *
 * UN solo vacío (21-dic-2026): antes iban dos tarjetas seguidas, «Aún no
 * tienes entrenos» y «Esta semana · Sin sesiones esta semana», que decían lo
 * mismo. Ahora «Esta semana» no se pinta si la semana está vacía del todo
 * (`panel-semana.tsx`) y este vacío lleva su rótulo con el rango y algo que
 * hacer: hablar con el entrenador o ver cuándo empieza el plan. En escritorio,
 * el texto a la izquierda y la acción a la derecha, en una sola franja.
 */
export function VacioDeHoy({
  nextIso,
  todayIso,
  rango,
}: {
  nextIso: string | null;
  todayIso: string;
  rango: string;
}) {
  // El mismo rótulo que «Tu forma» o «Tu próxima carrera» (`CabezaDeSeccion`),
  // en <p>: el título del vacío es el <h2>.
  const rotulo = (
    <p className={`${styles.sectionTitle} ${styles.vacioRotulo}`}>
      Esta semana<span className={styles.sectionSub}>{rango}</span>
    </p>
  );

  if (!nextIso) {
    return (
      <section data-tour="hoy-entreno" aria-labelledby="hoy-vacio" className={`vidrio ${styles.vacio}`}>
        <div className={styles.vacioTexto}>
          {rotulo}
          <h2 id="hoy-vacio" className={styles.vacioTitulo}>
            Aún no tienes entrenos
          </h2>
          <p className={styles.vacioCuando}>Cuando tu entrenador te prepare la semana, la verás aquí.</p>
        </div>
        <Link href="/coach" className={`pulsable ${styles.vacioEnlace}`}>
          Habla con tu entrenador
          <span className={styles.vacioEnlaceIcono} aria-hidden>
            <ChevronRight className="size-4" />
          </span>
        </Link>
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
    <section data-tour="hoy-entreno" aria-labelledby="hoy-vacio" className={`vidrio ${styles.vacio}`}>
      <div className={styles.vacioTexto}>
        {rotulo}
        <h2 id="hoy-vacio" className={styles.vacioTitulo}>
          Tu plan empieza el {weekdayLongFromIso(nextIso)} {dayNum(nextIso)} de {monthName(nextIso)}
        </h2>
        <p className={styles.vacioCuando}>{cuando}</p>
      </div>
      <Link href={`/calendario?ym=${nextIso.slice(0, 7)}`} className={`pulsable ${styles.vacioEnlace}`}>
        Ver el plan
        <span className={styles.vacioEnlaceIcono} aria-hidden>
          <ChevronRight className="size-4" />
        </span>
      </Link>
    </section>
  );
}

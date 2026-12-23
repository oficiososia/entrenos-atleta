import "server-only";

import Link from "next/link";
import { CalendarDays } from "lucide-react";

import { fetchNextScheduledDate } from "@/lib/athlete/queries";
import { dayNum, monthName, weekdayLongFromIso } from "@/lib/athlete/agenda";
import { INICIALES } from "@/components/calendario/labels";
import { buttonClassName } from "@/components/ui/button-clases";
import { LecturaFallida } from "@/components/ui/lectura-fallida";
import { cn } from "@/lib/utils";

import s from "./pantalla.module.css";

/**
 * SIN PLAN ESTA SEMANA (dirección A, 23-dic-2026): «Semana en blanco». La
 * semana dibujada (lo que ya pasó, relleno; hoy, con su borde; lo que viene,
 * a trazos), qué pasa y qué puedes hacer: si tu plan arranca otro día, cuándo
 * y «Ver el plan»; si no hay nada, escribir a tu entrenador o subir lo que
 * hayas hecho por tu cuenta. Distingue «no tienes nada» de «tu plan arranca
 * el día X» (la distinción que costó 179cc00/7fc3d7f).
 */
export async function HoyEmpty({ todayIso, semana }: { todayIso: string; semana: readonly string[] }) {
  const next = await fetchNextScheduledDate(todayIso);
  // Si no se pudo mirar lo que viene, no se puede decir que no viene nada.
  if (!next.ok) return <LecturaFallida titulo="No hemos podido cargar tus entrenos" />;
  return <VacioDeHoy nextIso={next.iso} todayIso={todayIso} semana={semana} />;
}

export function VacioDeHoy({
  nextIso,
  todayIso,
  semana,
}: {
  nextIso: string | null;
  todayIso: string;
  semana: readonly string[];
}) {
  return (
    <section data-tour="hoy-entreno" aria-labelledby="hoy-vacio" className={cn(s.tarjeta, s.calma)}>
      <ol className={s.semana} aria-hidden>
        {semana.map((iso, i) => (
          <li key={iso} data-hoy={iso === todayIso || undefined} data-pasado={iso < todayIso || undefined}>
            {INICIALES[i]}
            <i />
          </li>
        ))}
      </ol>
      <h3 id="hoy-vacio">Semana en blanco</h3>
      {nextIso ? (
        <p>
          Tu plan empieza el{" "}
          <b>
            {weekdayLongFromIso(nextIso)} {dayNum(nextIso)} de {monthName(nextIso)}
          </b>
          . Hasta entonces, muévete a tu aire.
        </p>
      ) : (
        <p>Tu entrenador aún no te ha preparado esta semana. Si has entrenado por tu cuenta, súbelo y contará en tu forma.</p>
      )}
      <div className={s.calmaAcciones}>
        {nextIso ? (
          <Link href={`/calendario?ym=${nextIso.slice(0, 7)}`} className={buttonClassName({ variant: "oro", size: "grande" })}>
            <CalendarDays className="size-5" aria-hidden />
            Ver el plan
          </Link>
        ) : (
          <>
            <Link href="/coach" aria-label="Escribir a tu entrenador" className={buttonClassName({ variant: "oro", size: "grande" })}>
              Escribir
            </Link>
            <Link href="/actividades?subir=1" className={buttonClassName({ variant: "outline", size: "grande" })}>
              Subir entreno
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

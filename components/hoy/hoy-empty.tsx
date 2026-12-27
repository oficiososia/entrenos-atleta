import "server-only";

import Link from "next/link";
import { CalendarDays } from "lucide-react";

import { fetchNextScheduledDate } from "@/lib/athlete/queries";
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
export async function HoyEmpty({
  todayIso,
  semana,
  haEntrenado = false,
}: {
  todayIso: string;
  semana: readonly string[];
  /** Consta alguna actividad esta semana (o no se pudieron leer): no está «en blanco». */
  haEntrenado?: boolean;
}) {
  const next = await fetchNextScheduledDate(todayIso);
  // Si no se pudo mirar lo que viene, no se puede decir que no viene nada.
  if (!next.ok) return <LecturaFallida titulo="No hemos podido cargar tus entrenos" />;
  return <VacioDeHoy nextIso={next.iso} todayIso={todayIso} semana={semana} haEntrenado={haEntrenado} />;
}

export function VacioDeHoy({
  nextIso,
  todayIso,
  semana,
  haEntrenado = false,
}: {
  nextIso: string | null;
  todayIso: string;
  semana: readonly string[];
  haEntrenado?: boolean;
}) {
  return (
    <section data-tour="hoy-entreno" aria-labelledby="hoy-vacio" className={cn(s.tarjeta, s.calma)}>
      {/* Con algo hecho, sus días los dibuja «Tu semana», debajo. */}
      {haEntrenado ? null : (
        <ol className={s.semana} aria-hidden>
          {semana.map((iso, i) => (
            <li key={iso} data-hoy={iso === todayIso || undefined} data-pasado={iso < todayIso || undefined}>
              {INICIALES[i]}
              <i />
            </li>
          ))}
        </ol>
      )}
      <h3 id="hoy-vacio">{haEntrenado ? "Semana sin plan" : "Semana en blanco"}</h3>
      {nextIso ? (
        <p>
          Tu plan empieza el{" "}
          <b>{fechaLarga(nextIso)}</b>
          . Hasta entonces, muévete a tu aire.
        </p>
      ) : (
        <p>
          Tu entrenador aún no te ha preparado esta semana.{" "}
          {haEntrenado ? "Lo que entrenes suma igual en tu forma." : "Si has entrenado por tu cuenta, súbelo y contará en tu forma."}
        </p>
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

const FECHA_LARGA = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/**
 * «lunes, 5 de enero»: el mes entero (con el abreviado, «ene.», la frase
 * acababa en dos puntos seguidos). La fecha ISO se lee a mediodía UTC y se
 * escribe en UTC: así ningún huso la mueve de día.
 */
function fechaLarga(iso: string): string {
  return FECHA_LARGA.format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));
}

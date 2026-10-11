import { Suspense } from "react";
import { Activity } from "lucide-react";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getAthleteZones,
  umbralesEnPantalla,
} from "@/lib/athlete/zones-queries";
import { Card, CardContent } from "@/components/ui/card";
import { Page, Prose } from "@/components/layout/layouts";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

import {
  PhysiologyForm,
  type PhysiologyInitial,
  type PropuestaPendiente,
} from "./physiology-form";
import { FtpDriftSuggestion } from "./ftp-drift-suggestion";
import { MaxHrSuggestion } from "./max-hr-suggestion";
import { ZonesTables } from "./zones-table";

/**
 * La FC (suya) y el FTP espejo (el del TSS) de `athlete_physiology`.
 * `null` = la consulta FALLÓ (no «no tiene fila», que vuelve con todo a
 * `null`). Pintar el formulario en blanco ante un fallo invita a guardarlo.
 */
async function getPhysiology(athleteId: string): Promise<{
  ftp_watts: number | null;
  threshold_hr: number | null;
  max_hr: number | null;
} | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_physiology")
    .select("ftp_watts, threshold_hr, max_hr")
    .eq("athlete_id", athleteId)
    .maybeSingle();

  if (error) {
    console.error("[zonas.page] athlete_physiology", error);
    return null;
  }

  return {
    ftp_watts: data?.ftp_watts ?? null,
    threshold_hr: data?.threshold_hr ?? null,
    max_hr: data?.max_hr ?? null,
  };
}

/**
 * Las propuestas de umbral que el atleta tiene pendientes con su entrenador.
 * `null` = no se han podido leer (se dice en la página, no se calla).
 */
async function getPropuestasPendientes(
  athleteId: string,
): Promise<PropuestaPendiente[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_threshold_proposals")
    .select("discipline_id, proposed_pace_seconds, proposed_cycling_decimal, proposed_at")
    .eq("athlete_id", athleteId)
    .eq("status", "pending");
  if (error) {
    console.error("[zonas.page] athlete_threshold_proposals", error);
    return null;
  }
  return (data ?? []).map((r) => ({
    disciplineId: r.discipline_id,
    paceSeconds: r.proposed_pace_seconds,
    cyclingDecimal:
      r.proposed_cycling_decimal != null ? Number(r.proposed_cycling_decimal) : null,
    proposedAt: r.proposed_at,
  }));
}

/**
 * `athletes.body_weight_kg` — solo hace falta para traducir el FTP en vatios
 * a los W/kg con los que planifica el entrenador.
 */
function extractBodyWeightKg(athlete: Athlete): number | null {
  const raw = athlete.body_weight_kg;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? raw
    : null;
}

export default async function ZonasPage() {
  const athlete = await requireAthlete();
  const bodyWeightKg = extractBodyWeightKg(athlete);
  const [physiology, pendientes] = await Promise.all([
    getPhysiology(athlete.id),
    getPropuestasPendientes(athlete.id),
  ]);
  // Las zonas salen del umbral del ENTRENADOR (la misma cascada que ve él);
  // de physiology solo se toma el FTP en vatios del TSS para los vatios de la
  // bici. Ver `lib/athlete/zones-queries.ts`.
  const supabase = await createClient();
  const disciplines = physiology
    ? await getAthleteZones(supabase, athlete.id, {
        ftpWattsEspejo: physiology.ftp_watts,
        bodyWeightKg,
      })
    : null;

  if (!physiology || !disciplines) {
    return (
      <Page>
        <h1 className="mb-6 text-2xl font-semibold text-[color:var(--color-fg)]">
          Zonas y umbrales
        </h1>
        <LecturaFallida titulo="No hemos podido cargar tus umbrales" />
      </Page>
    );
  }

  const vigente = umbralesEnPantalla(disciplines);
  const initial: PhysiologyInitial = {
    ftp_watts: vigente.ftpWatts,
    threshold_hr: physiology.threshold_hr,
    max_hr: physiology.max_hr,
    threshold_pace_s_per_km: vigente.thresholdPaceSPerKm,
    css_swim_s_per_100m: vigente.cssSwimSPer100m,
  };

  return (
    <Page>
      <header className="mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Activity
            className="size-5 text-[color:var(--color-brand)]"
            aria-hidden
          />
        </div>
        <div>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Zonas y umbrales
          </h1>
          {/* 60ch (`--layout-measure-desc`) y no el ancho del lienzo. Esta
              frase es la que puso a /zonas en cabeza del informe: medida a
              1440px daba 110 caracteres en una sola línea —el récord de las
              catorce rutas, y veinte por encima del techo de 90 que fija el
              contrato—. El tope entra en `sm:` y no en `lg:` porque el escalón
              que hace daño es el de tablet: a 834px de ventana el contenido
              útil son 786px y esta misma frase se leería de borde a borde. Por
              debajo de 640 no muerde: a 390px el texto ya solo dispone de
              358px y envuelve igual que siempre. */}
          <p className="text-sm text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
            Tus umbrales traducen las zonas que te prescribe tu entrenador. Sin
            ellos tampoco hay TSS, IF ni curva PMC.
          </p>
        </div>
      </header>

      {/* Los dos avisos van a medida de lectura, y esa es toda la «variante
          responsive» que les faltaba: son párrafos dirigidos al atleta —«tu
          curva de potencia sugiere FTP = 265W», «tus entrenos dicen que tu
          pulso máximo es 188 ppm»— con dos o tres botones debajo, y a 1136px
          de lienzo se leían de un tirón de un extremo a otro del monitor.
          `<Prose>` los deja en 68ch (~605px) a partir de 1024 y no toca nada
          por debajo.

          Envolver el `<Suspense>` y no lo de dentro es deliberado: los dos
          resuelven a `null` en el caso normal, y un `<div>` sin contenido ni
          margen mide cero — no hay hueco reservado que luego se desplome.

          Sin esqueleto, A PROPÓSITO. `FtpDriftSuggestion` devuelve `null` en el
          caso normal —el FTP modelado no se ha ido más de un ±3% del guardado—,
          así que un hueco reservado se desplomaba al resolverse y empujaba
          hacia arriba todo lo de debajo: 96 px de salto, CLS 0,0735 medido en
          390×844. Reservar sitio para algo que casi nunca llega es además una
          promesa falsa: una caja que late y luego no trae nada. */}
      <Prose>
        <Suspense fallback={null}>
          <MaxHrSuggestion />
        </Suspense>

        <Suspense fallback={null}>
          <FtpDriftSuggestion />
        </Suspense>
      </Prose>

      {/* El formulario y su letra pequeña, en `<Prose>`.
          Un formulario es texto seguido con huecos: la medida de lectura es la
          que manda, no el ancho del monitor. Medido antes de tocar nada, sus
          cinco campos —cinco cifras cortas: «245», «168», «188», «4:15»,
          «1:35»— se estiraban a casi 600px CADA UNO dentro del `max-w-2xl`, y
          soltarlos al lienzo de `<Page>` los habría llevado a 1136px: un riel
          de más de un metro de píxeles para escribir tres dígitos. `<Prose>`
          los planta en 605px y el reparto en dos columnas que hace
          `physiology-form.tsx` los baja a ~275px, que es lo que mide un campo
          numérico honrado.

          El aviso de abajo entra en el mismo envoltorio porque habla DEL
          formulario —quién puede ver estos valores y qué recalculan—: dejarlo
          fuera lo habría estirado a 1136px justo debajo de una tarjeta de 605,
          que es la clase de escalón que delata una maqueta cosida a mano. */}
      <Prose>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <PhysiologyForm
              initial={initial}
              pendientes={pendientes}
              bodyWeightKg={bodyWeightKg}
            />
          </CardContent>
        </Card>

        {/* ── OJO: `<Prose>` NO basta para el texto pequeño ────────────────
            Esta línea es la que medía 128 caracteres tras meter la página en
            `<Page>` + `<Prose>`, y el motivo merece quedar escrito porque no
            es evidente y va a repetirse en otras rutas.

            `<Prose>` acota a `68ch`, y el `ch` se resuelve contra el tamaño de
            letra DEL ELEMENTO QUE LLEVA EL TOPE — el propio `<Prose>`, que
            hereda los 16px del cuerpo. Medido en el navegador, eso son 708px,
            no los ~605 que estima `PRIMITIVAS.md`. Ese ancho da 68 caracteres
            a un texto de 16px… y 128 a uno de 12px como este. El tope se
            hereda en PÍXELES, no en caracteres.

            La consecuencia práctica: un `ch` puesto sobre el propio texto se
            corrige solo —60ch de un `text-xs` son ~468px y siguen siendo ~60
            caracteres—, mientras que el mismo `ch` puesto sobre un envoltorio
            de otro tamaño de letra miente. Por eso el tope va aquí y no en el
            `<Prose>` de fuera. */}
        <p className="mt-4 text-xs text-[color:var(--color-fg-subtle)] sm:max-w-[var(--layout-measure-desc)]">
          Tu umbral (FTP, ritmo y CSS) lo fija tu entrenador: lo que cambies
          aquí le llega como propuesta y, si la adopta, tus zonas y tu carga de
          entrenamiento se recalculan. La frecuencia cardiaca es tuya y se
          guarda al momento.
        </p>
      </Prose>

      <ZonesTables disciplines={disciplines} />
    </Page>
  );
}

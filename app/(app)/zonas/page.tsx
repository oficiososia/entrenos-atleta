import { Suspense } from "react";
import { Activity } from "lucide-react";

import { requireAthlete, type Athlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAthleteZones } from "@/lib/athlete/zones-queries";
import { Card, CardContent } from "@/components/ui/card";
import { Page, Prose } from "@/components/layout/layouts";
import { LecturaFallida } from "@/components/ui/lectura-fallida";

import { PhysiologyForm, type PhysiologyInitial } from "./physiology-form";
import { FtpDriftSuggestion } from "./ftp-drift-suggestion";
import { MaxHrSuggestion } from "./max-hr-suggestion";
import { ZonesTables } from "./zones-table";

/**
 * `null` = la consulta FALLÓ (no «no tiene umbrales», que es una fila vacía y
 * vuelve como objeto con todo a `null`). La diferencia importa aquí más que en
 * ninguna otra pantalla: pintar el formulario en blanco ante un fallo invita a
 * guardarlo, y guardarlo borraría los umbrales de verdad.
 */
async function getPhysiology(
  athleteId: string,
): Promise<PhysiologyInitial | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("athlete_physiology")
    .select(
      "ftp_watts, threshold_hr, max_hr, threshold_pace_s_per_km, css_swim_s_per_100m",
    )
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
    threshold_pace_s_per_km: data?.threshold_pace_s_per_km ?? null,
    css_swim_s_per_100m: data?.css_swim_s_per_100m ?? null,
  };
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
  const initial = await getPhysiology(athlete.id);

  if (!initial) {
    return (
      <Page>
        <h1 className="mb-6 text-2xl font-semibold text-[color:var(--color-fg)]">
          Zonas y umbrales
        </h1>
        <LecturaFallida titulo="No hemos podido cargar tus umbrales" />
      </Page>
    );
  }

  // Las zonas salen de los MISMOS umbrales que edita el formulario de abajo,
  // así que se reutiliza `initial` en vez de volver a consultarlos: la única
  // consulta extra es la de `zone_definitions` (24 filas, tabla de catálogo).
  const supabase = await createClient();
  const disciplines = await getAthleteZones(supabase, {
    cssSwimSPer100m: initial.css_swim_s_per_100m,
    thresholdPaceSPerKm: initial.threshold_pace_s_per_km,
    ftpWatts: initial.ftp_watts,
    bodyWeightKg: extractBodyWeightKg(athlete),
  });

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
            <PhysiologyForm initial={initial} />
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
          Estos valores los puede ver y editar tu entrenador. Cualquier cambio
          recalcula automáticamente la carga de entrenamiento de tus actividades
          de Strava.
        </p>
      </Prose>

      <ZonesTables disciplines={disciplines} />
    </Page>
  );
}

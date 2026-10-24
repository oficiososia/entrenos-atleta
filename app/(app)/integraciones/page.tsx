import type { Metadata } from "next";
import { AlertCircle, CheckCircle2, Plug } from "lucide-react";

import { Page } from "@/components/layout/layouts";
import { requireAthlete } from "@/lib/auth";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { avisoDeAlta } from "@/lib/intervals-icu/desenlace-alta";
import { STRAVA_ERROR_MESSAGES } from "@/lib/strava/status";
import { AsistenteIntegraciones } from "@/components/integraciones/asistente";
import { AvisoDelAlta, IntervalsIcuStatusCard } from "@/components/intervals-icu/status-card";

export const metadata: Metadata = {
  title: "Integraciones",
};

/**
 * Integraciones: el asistente para que el atleta conecte intervals.icu (los
 * entrenos al reloj) y Strava (sus actividades). Lo pidió el entrenador el
 * 24-oct para darles acceso a sus atletas. Enlazada desde `/ajustes` y desde el
 * inicio cuando no tiene nada conectado.
 *
 * Aquí vuelven también los OAuth: Strava con `?connected=1` / `?error=…`
 * (cuando se pulsó desde aquí) e intervals.icu con `?icu=…`.
 *
 * Con permiso de intervals.icu (`hasToken`) se pinta además la tarjeta de lo
 * que se puede hacer con él (comprobar reloj, traer entrenos, desconectar).
 */
export default async function IntegracionesPage({
  searchParams,
}: {
  searchParams: Promise<{ icu?: string; connected?: string; error?: string }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;
  const { entrada, icu } = await leerIntegraciones();

  const desenlaceIcu = avisoDeAlta(params.icu);
  const errorStrava = params.error
    ? (STRAVA_ERROR_MESSAGES[params.error] ?? `Strava ha devuelto: ${params.error}`)
    : null;

  const avisos = (
    <>
      {desenlaceIcu && !icu.hasToken ? <AvisoDelAlta aviso={desenlaceIcu} /> : null}
      {params.connected === "1" && !errorStrava ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Strava conectado.
        </p>
      ) : null}
      {errorStrava ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-3 py-2 text-sm text-[color:var(--color-danger-text)]"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {errorStrava}
        </p>
      ) : null}
    </>
  );

  return (
    <Page>
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <header className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
            <Plug className="size-5 text-[color:var(--color-brand)]" aria-hidden />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Integraciones</h1>
            <p className="text-sm text-[color:var(--color-fg-subtle)]">
              Tus entrenos al reloj y tus actividades, sin hacer nada a mano.
            </p>
          </div>
        </header>

        <AsistenteIntegraciones
          athleteId={athlete.id}
          entrada={entrada}
          icuAthleteId={icu.icuAthleteId}
          avisos={avisos}
        />

        {icu.hasToken ? (
          <IntervalsIcuStatusCard
            icuAthleteId={icu.icuAthleteId}
            conectadas={icu.estado?.conectadas ?? null}
            llegaAlDispositivo={icu.estado?.llegaAlDispositivo ?? false}
            platformsCheckedAt={icu.platformsCheckedAt}
            desenlace={desenlaceIcu}
          />
        ) : null}
      </div>
    </Page>
  );
}

import type { Metadata } from "next";
import { Plug } from "lucide-react";

import { Page } from "@/components/layout/layouts";
import { requireAthlete } from "@/lib/auth";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { avisoDeAlta } from "@/lib/intervals-icu/desenlace-alta";
import { AsistenteIntegraciones } from "@/components/integraciones/asistente";
import { AvisoDelAlta, IntervalsIcuStatusCard } from "@/components/intervals-icu/status-card";

export const metadata: Metadata = {
  title: "Integraciones",
};

/**
 * Integraciones: el asistente para que el atleta conecte intervals.icu (los
 * entrenos al reloj y, de vuelta, lo que ha hecho). Lo pidió el entrenador el
 * 24-oct para darles acceso a sus atletas. Enlazada desde `/ajustes` y desde el
 * inicio cuando no tiene nada conectado.
 *
 * Aquí vuelve también el OAuth de intervals.icu, con `?icu=…`.
 *
 * Con permiso de intervals.icu (`hasToken`) se pinta además la tarjeta de lo
 * que se puede hacer con él (comprobar reloj, traer entrenos, desconectar).
 */
export default async function IntegracionesPage({
  searchParams,
}: {
  searchParams: Promise<{ icu?: string }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;
  const { entrada, icu } = await leerIntegraciones();

  const desenlaceIcu = avisoDeAlta(params.icu);

  const avisos = (
    <>
      {desenlaceIcu && !icu.hasToken ? <AvisoDelAlta aviso={desenlaceIcu} /> : null}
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

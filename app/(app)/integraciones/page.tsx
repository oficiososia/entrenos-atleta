import type { Metadata } from "next";

import { Page } from "@/components/layout/layouts";
import { requireAthlete } from "@/lib/auth";
import { leerIntegraciones } from "@/lib/integraciones/leer";
import { avisoDeAlta } from "@/lib/intervals-icu/desenlace-alta";
import { AsistenteIntegraciones } from "@/components/integraciones/asistente";
import { RelojAMano } from "@/components/integraciones/reloj-a-mano";
import { textosDelReloj } from "@/lib/intervals-icu/textos-del-reloj";
import { esPasoId } from "@/lib/integraciones/pasos";
import {
  AvisoDelAlta,
  IntervalsIcuStatusCard,
} from "@/components/intervals-icu/status-card";
import { Cielo } from "@/components/layout/cielo";
import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { Pantalla } from "@/components/layout/transiciones";

export const metadata: Metadata = {
  title: "Integraciones",
};

/**
 * Integraciones: el asistente para que el atleta conecte intervals.icu (los
 * entrenos al reloj y, de vuelta, lo que ha hecho). Lo pidió el entrenador el
 * 24-oct para darles acceso a sus atletas. Enlazada desde `/ajustes` y desde el
 * inicio cuando no tiene nada conectado.
 *
 * Aquí vuelve también el OAuth de intervals.icu, con `?icu=…`. Con `?paso=…`
 * abre ese paso (el «Cómo grabarlo» de una sesión sin datos del reloj).
 *
 * Con permiso de intervals.icu (`hasToken`) se pinta además la tarjeta de lo
 * que se puede hacer con él (comprobar reloj, desconectar).
 *
 * SIN ALTA DE OAUTH (21-dic-2026, `EstadoDelReloj.conectable`), ni asistente
 * ni estado: `RelojAMano`, que dice que la conexión automática llegará pronto
 * y ofrece descargar el entreno y subir la actividad.
 */
export default async function IntegracionesPage({
  searchParams,
}: {
  searchParams: Promise<{ icu?: string; paso?: string }>;
}) {
  const athlete = await requireAthlete();
  const params = await searchParams;
  const { entrada, icu, reloj } = await leerIntegraciones();

  const desenlaceIcu = avisoDeAlta(params.icu);

  const avisos = (
    <>
      {desenlaceIcu && !icu.hasToken ? (
        <AvisoDelAlta aviso={desenlaceIcu} />
      ) : null}
    </>
  );

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <div className="mx-auto w-full max-w-xl">
            <CabeceraDeAjustes
              volver
              titulo="Integraciones"
              // Quién es intervals.icu, en una línea (plan de intuitividad, P8):
              // el asistente lo nombraba sin presentarlo.
              // Sin alta de OAuth, sin prometer que nada llegue solo
              // (lib/intervals-icu/textos-del-reloj.ts).
              descripcion={textosDelReloj(reloj.conectable).integraciones}
            />
            {!reloj.conectable ? (
              // Sin alta de OAuth el asistente no se puede terminar: la tarjeta
              // que dice la verdad y lo que sí funciona (components/integraciones/reloj-a-mano.tsx).
              <RelojAMano enlazadoAntes={entrada.icu.configured} />
            ) : (
            <div className="flex flex-col gap-6">
              <AsistenteIntegraciones
                athleteId={athlete.id}
                entrada={entrada}
                icuAthleteId={icu.icuAthleteId}
                avisos={avisos}
                pasoInicial={esPasoId(params.paso) ? params.paso : null}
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
            )}
          </div>
        </Page>
      </Cielo>
    </Pantalla>
  );
}

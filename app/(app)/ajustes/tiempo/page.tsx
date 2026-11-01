import { Page, Prose } from "@/components/layout/layouts";
import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { Pantalla } from "@/components/layout/transiciones";
import { requireAthlete } from "@/lib/auth";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";

import { GestorDeSitios } from "./gestor";

export const metadata = { title: "Tus sitios para el tiempo" };

/**
 * «Tus sitios para el tiempo» — hasta cinco sitios guardados en la cuenta, uno
 * principal (el de «Hoy», el calendario y la mejor hora); los demás, para
 * mirarlos o compararlos en «El tiempo» (`/tiempo`). Y el interruptor de
 * «usar mi ubicación» en este dispositivo. Solo España, como el resto de
 * «Dónde entrenar». La gestión, en `gestor.tsx`.
 */
export default async function TiempoPage() {
  await requireAthlete();
  const { sitios, fallo } = await leerMisSitios();

  return (
    <Pantalla>
      <Page>
        <VolverAAjustes />
        <header className="mb-8">
          <h1 className="text-[length:var(--fs-8)] font-bold leading-tight tracking-[-0.025em] text-[color:var(--color-fg)]">
            Tus sitios para el tiempo
          </h1>
        </header>
        <Prose>
          <GestorDeSitios sitios={sitios} fallo={fallo} />
        </Prose>
      </Page>
    </Pantalla>
  );
}

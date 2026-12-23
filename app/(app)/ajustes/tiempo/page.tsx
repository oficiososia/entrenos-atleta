import { CabeceraDeAjustes } from "@/components/cuenta/cabecera-de-ajustes";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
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
 * «Dónde entrenar». La gestión, en `gestor.tsx`: tres grupos de filas con la
 * base de iPhone (23-dic-2026). Mientras llegan los sitios, `loading.tsx`.
 */
export default async function TiempoPage() {
  await requireAthlete();
  const { sitios, fallo } = await leerMisSitios();

  return (
    <Pantalla>
      <Cielo alto="corto">
        <Page>
          <CabeceraDeAjustes
            volver
            titulo="Tus sitios para el tiempo"
            descripcion="El principal es el de Hoy y el calendario; los demás, para mirarlos en El tiempo."
          />
          <GestorDeSitios sitios={sitios} fallo={fallo} />
        </Page>
      </Cielo>
    </Pantalla>
  );
}

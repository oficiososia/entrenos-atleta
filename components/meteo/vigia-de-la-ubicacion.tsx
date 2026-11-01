import "server-only";

import { Suspense } from "react";

import { posicionDelDispositivo } from "@/lib/meteo/posicion-del-tiempo";
import { principalDe } from "@/lib/meteo/sitios";
import { leerMisSitios } from "@/lib/meteo/sitios-queries";

import { VigiaCliente } from "./vigia-cliente";

/**
 * El vigía de «usar mi ubicación», UNO para toda la app: lo monta el layout de
 * `(app)`. Le baja al cliente la localidad guardada y la posición del
 * dispositivo que se está usando ya (la cookie), para que decida sin preguntar
 * de más (`vigia-cliente.tsx`). Sin localidad guardada no se monta: no hay
 * nada que sustituir.
 */
export function VigiaDeLaUbicacion() {
  return (
    <Suspense fallback={null}>
      <Vigia />
    </Suspense>
  );
}

async function Vigia() {
  const guardada = principalDe((await leerMisSitios()).sitios);
  if (!guardada) return null;
  const actual = await posicionDelDispositivo();
  return <VigiaCliente guardada={{ lat: guardada.lat, lon: guardada.lon }} actual={actual} />;
}

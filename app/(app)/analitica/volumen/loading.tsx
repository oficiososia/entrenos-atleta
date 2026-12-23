import { Detalle } from "@/components/analitica/portada";
import { VolumenEsqueleto } from "@/components/analitica/esqueletos-de-detalle";

/** El esqueleto de la pantalla: la barra de verdad y la misma pila de tarjetas. */
export default function Loading() {
  return (
    <Detalle id="volumen">
      <VolumenEsqueleto />
    </Detalle>
  );
}

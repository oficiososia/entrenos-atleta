import { Detalle } from "@/components/analitica/portada";
import { CurvaEsqueleto } from "@/components/analitica/esqueletos-de-detalle";

/** El esqueleto de la pantalla: la barra de verdad y la misma pila de tarjetas. */
export default function Loading() {
  return (
    <Detalle id="potencia">
      <CurvaEsqueleto de="potencia" />
    </Detalle>
  );
}

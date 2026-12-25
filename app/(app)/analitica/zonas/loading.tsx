import { Detalle } from "@/components/analitica/portada";
import { ZonasEsqueleto } from "@/components/analitica/esqueletos-de-detalle";

/** El esqueleto de la pantalla: la barra de verdad y la misma pila de tarjetas. */
export default function Loading() {
  return (
    <Detalle id="zonas">
      <ZonasEsqueleto />
    </Detalle>
  );
}

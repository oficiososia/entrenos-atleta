import { CompararRutasEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeRuta } from "@/components/rutas/marco";

/** Silueta de `/rutas/comparar`: la misma cabecera que la página y la comparativa en hueso. */
export default function Loading() {
  return (
    <MarcoDeRuta titulo="Comparar rutas" descripcion="El mismo día y a la misma hora de salida, para ver cuál conviene.">
      <CompararRutasEsqueleto />
    </MarcoDeRuta>
  );
}

import { MapaGrandeEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeMisRutas } from "@/components/rutas/marco";

/** Silueta de `/rutas/mapa`: la misma cabecera que la página y la caja del mapa, vacía. */
export default function Loading() {
  return (
    <MarcoDeMisRutas seccion="mapa">
      <MapaGrandeEsqueleto etiqueta="Cargando el mapa…" />
    </MarcoDeMisRutas>
  );
}

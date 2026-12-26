import { ListaDeSegmentosEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeMisRutas } from "@/components/rutas/marco";

/**
 * Silueta de `/rutas/segmentos`: la misma cabecera que la página y la lista en
 * hueso. Vive en el grupo `(inicio)` para valer SOLO para esa pantalla y no
 * para la ficha de un segmento ni para «Crear segmento».
 */
export default function Loading() {
  return (
    <MarcoDeMisRutas seccion="segmentos">
      <ListaDeSegmentosEsqueleto />
    </MarcoDeMisRutas>
  );
}

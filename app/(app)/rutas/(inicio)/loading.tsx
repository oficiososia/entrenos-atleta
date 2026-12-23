import { ListaDeRutasEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeMisRutas } from "@/components/rutas/marco";

/**
 * Silueta de `/rutas`: la misma cabecera que la página (no depende de los
 * datos) y la lista en hueso. Vive en el grupo `(inicio)` para valer SOLO
 * para `/rutas`.
 */
export default function Loading() {
  return (
    <MarcoDeMisRutas seccion="rutas">
      <ListaDeRutasEsqueleto />
    </MarcoDeMisRutas>
  );
}

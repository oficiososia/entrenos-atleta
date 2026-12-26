import { NuevaRutaEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeRuta } from "@/components/rutas/marco";
import { ModosDeNuevaRuta } from "@/components/rutas/modos-de-nueva-ruta";

/**
 * Silueta de `/rutas/nueva`: la misma cabecera que la página y el formulario
 * en hueso. Aquí no se sabe si llega `?con=pueblos`: el selector marca «GPX»
 * hasta que llega la página.
 */
export default function Loading() {
  return (
    <MarcoDeRuta
      titulo="Nueva ruta"
      descripcion="Con un GPX, con sus pueblos de paso o tocando puntos en el mapa."
      extra={<ModosDeNuevaRuta actual="gpx" />}
    >
      <NuevaRutaEsqueleto />
    </MarcoDeRuta>
  );
}

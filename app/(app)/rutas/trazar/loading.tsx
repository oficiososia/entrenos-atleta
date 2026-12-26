import { TrazarEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeRuta } from "@/components/rutas/marco";
import { ModosDeNuevaRuta } from "@/components/rutas/modos-de-nueva-ruta";

/**
 * Silueta de `/rutas/trazar`: la misma cabecera que la página y la caja del
 * mapa. Aquí no se sabe si se parte de una ruta o de un segmento (`?ruta=`,
 * `?segmento=`): se pinta la de «Nueva ruta», que es por donde más se entra.
 */
export default function Loading() {
  return (
    <MarcoDeRuta
      titulo="Nueva ruta"
      descripcion="Con un GPX, con sus pueblos de paso o tocando puntos en el mapa."
      extra={<ModosDeNuevaRuta actual="mapa" />}
    >
      <TrazarEsqueleto />
    </MarcoDeRuta>
  );
}

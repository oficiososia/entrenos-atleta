import { LienzoDeRutas } from "@/components/rutas/marco";
import { ElegirSalidaEsqueleto } from "@/components/segmentos/esqueletos";
import { CabeceraDeSegmentos } from "@/components/segmentos/marco";

/**
 * Silueta de «Crear segmento»: la misma cabecera que la página y la lista de
 * salidas en hueso. Aquí no se sabe si llega `?actividad=` o `?ruta=`: sale
 * la de elegir (por donde más se entra) hasta que la página pinta la suya.
 */
export default function Loading() {
  return (
    <LienzoDeRutas>
      <CabeceraDeSegmentos titulo="Crear segmento" descripcion="Elige la salida de la que quieres sacar el trozo." />
      <ElegirSalidaEsqueleto />
    </LienzoDeRutas>
  );
}

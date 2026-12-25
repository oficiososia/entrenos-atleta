import { LienzoDeRutas } from "@/components/rutas/marco";
import { SegmentoEsqueleto } from "@/components/segmentos/esqueletos";
import { CabeceraDeSegmentos } from "@/components/segmentos/marco";

/**
 * Silueta de la ficha de un segmento: la cabecera con «‹ Segmentos» y el hueco
 * del nombre, el mapa, sus acciones, el perfil, el mejor y el último y la
 * tabla en hueso. La misma que el `<Suspense>` de la página.
 */
export default function Loading() {
  return (
    <LienzoDeRutas>
      <CabeceraDeSegmentos titulo={null} />
      <SegmentoEsqueleto />
    </LienzoDeRutas>
  );
}

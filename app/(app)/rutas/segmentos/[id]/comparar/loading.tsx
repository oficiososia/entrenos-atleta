import { LienzoDeRutas } from "@/components/rutas/marco";
import { CompararPasosEsqueleto } from "@/components/segmentos/esqueletos";
import { A_SEGMENTOS, CabeceraDeSegmentos } from "@/components/segmentos/marco";

/**
 * Silueta de «Comparar pasos»: su cabecera (el título no depende de los datos;
 * la línea del segmento, en hueso) y los dos grupos y la tabla en hueso. La
 * misma que el `<Suspense>` de la página. Aquí no se sabe el id del segmento:
 * la vuelta lleva a «Segmentos» hasta que llega la página, con el mismo ancho
 * de barra.
 */
export default function Loading() {
  return (
    <LienzoDeRutas>
      <CabeceraDeSegmentos vuelta={{ href: A_SEGMENTOS.href, texto: "El segmento" }} titulo="Comparar pasos" descripcion={null} />
      <CompararPasosEsqueleto />
    </LienzoDeRutas>
  );
}

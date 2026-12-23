import { RutaEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeRuta } from "@/components/rutas/marco";

/**
 * Silueta de una ruta: la cabecera con «‹ Mis rutas» y el hueco del nombre, el
 * mapa, las acciones y los controles en hueso. La misma que el `<Suspense>` de
 * la página.
 */
export default function Loading() {
  return (
    <MarcoDeRuta titulo={null}>
      <RutaEsqueleto />
    </MarcoDeRuta>
  );
}

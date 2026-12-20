import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";

/**
 * LAS TRES FORMAS DE AÑADIR UNA RUTA: un GPX (`/rutas/nueva`), los pueblos de
 * paso (`/rutas/nueva?con=pueblos`) o tocando puntos en el mapa
 * (`/rutas/trazar`, desde el 20-dic-2026).
 */
export function ModosDeNuevaRuta({ actual }: { actual: "gpx" | "pueblos" | "mapa" }) {
  return (
    <SelectorSegmentadoDeEnlaces
      etiqueta="Cómo"
      valor={actual}
      opciones={[
        { id: "gpx", etiqueta: "GPX", href: "/rutas/nueva" },
        { id: "pueblos", etiqueta: "Pueblos", href: "/rutas/nueva?con=pueblos" },
        { id: "mapa", etiqueta: "En el mapa", href: "/rutas/trazar" },
      ]}
    />
  );
}

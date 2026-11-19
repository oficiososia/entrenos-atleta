import { SelectorSegmentadoDeEnlaces } from "@/components/ui/selector-segmentado";

/**
 * LAS TRES SECCIONES DE «MIS RUTAS»: Rutas (`/rutas`: las guardadas y su
 * tiempo), Mapa (`/rutas/mapa`: todas sus salidas) y Segmentos
 * (`/rutas/segmentos`: «Mis segmentos»). El selector común de la app, en la
 * cabecera de las tres pantallas; cada una es su propia ruta (cada una lee lo
 * suyo, y solo el mapa carga el mapa).
 *
 * `dia` es el día con el que se llegó a «Rutas» desde «Hoy»: se conserva al
 * volver a ella.
 */
export type SeccionDeMisRutas = "rutas" | "mapa" | "segmentos";

export function SeccionesDeMisRutas({ actual, dia }: { actual: SeccionDeMisRutas; dia?: string | null }) {
  return (
    <SelectorSegmentadoDeEnlaces
      etiqueta="Secciones de Mis rutas"
      valor={actual}
      opciones={[
        { id: "rutas", etiqueta: "Rutas", href: dia ? `/rutas?dia=${dia}` : "/rutas" },
        { id: "mapa", etiqueta: "Mapa", href: "/rutas/mapa" },
        { id: "segmentos", etiqueta: "Segmentos", href: "/rutas/segmentos" },
      ]}
    />
  );
}

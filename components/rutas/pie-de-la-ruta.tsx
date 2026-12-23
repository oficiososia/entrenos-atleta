import type { RutaResumen } from "@/lib/rutas/mis-rutas";

import { CLASE_PIE } from "@/components/cuenta/lista-de-ajustes";
import { cn } from "@/lib/utils";

import styles from "./mis-rutas.module.css";

/**
 * EL PIE DE «MIS RUTAS» donde se enseñan datos de otros: la previsión
 * (Open-Meteo, CC BY 4.0, la atribución que llega por prop porque su módulo
 * es `server-only`) y, en una ruta trazada por pueblos o en el mapa, el trazado (BRouter
 * sobre datos de © OpenStreetMap, ODbL). Una ruta de pueblos que BRouter no
 * pudo trazar va en línea recta y lo dice aquí también. Sin hooks.
 */
export function PieDeLaRuta({
  ruta,
  atribucion,
}: {
  ruta: Pick<RutaResumen, "origen" | "enLineaRecta"> | null;
  atribucion: string;
}) {
  const trazada = (ruta?.origen === "pueblos" && !ruta.enLineaRecta) || ruta?.origen === "trazada";
  return (
    <p className={cn(CLASE_PIE, styles.pie)}>
      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
        {atribucion}
      </a>
      {trazada && (
        <>
          {" · Ruta: "}
          <a href="https://brouter.de/" target="_blank" rel="noopener noreferrer">
            BRouter
          </a>
          {", "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            © OpenStreetMap
          </a>
        </>
      )}
      {ruta?.origen === "pueblos" && ruta.enLineaRecta && " · Ruta en línea recta entre pueblos"}
    </p>
  );
}

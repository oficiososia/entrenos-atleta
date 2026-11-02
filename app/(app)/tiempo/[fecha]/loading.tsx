import { Pantalla } from "@/components/layout/transiciones";
import { TiempoCargando } from "@/components/meteo/tiempo-cargando";

/**
 * Estado de CARGA de la vista «El tiempo»: el cielo y la forma de lo que pinta
 * `page.tsx` (`TiempoCargando`), para que no herede el esqueleto de otra
 * pantalla.
 */
export default function Loading() {
  return (
    <Pantalla>
      <TiempoCargando />
    </Pantalla>
  );
}

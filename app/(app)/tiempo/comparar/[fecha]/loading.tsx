import { Pantalla } from "@/components/layout/transiciones";
import { TiempoCargando } from "@/components/meteo/tiempo-cargando";

/** Estado de CARGA de «Comparar»: el mismo cielo y la forma de la pantalla (`TiempoCargando`). */
export default function Loading() {
  return (
    <Pantalla>
      <TiempoCargando comparar />
    </Pantalla>
  );
}

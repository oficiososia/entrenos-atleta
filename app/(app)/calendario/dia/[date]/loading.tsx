import { FichaEsqueleto } from "@/components/detalle-sesion/ficha-esqueleto";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * Estado de CARGA del detalle de un día: la ficha de la sesión con su forma
 * exacta (`components/detalle-sesion/ficha-esqueleto.tsx`). Sin este fichero
 * heredaría el esqueleto del Calendario, que no se parece en nada.
 */
export default function Loading() {
  return (
    <Pantalla>
      <FichaEsqueleto />
    </Pantalla>
  );
}

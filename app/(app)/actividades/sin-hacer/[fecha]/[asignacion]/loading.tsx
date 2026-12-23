import { EsqueletoDeLaFicha } from "@/components/actividades/ficha/esqueleto";
import { Pantalla } from "@/components/layout/transiciones";

/** El esqueleto de la sesión que no se hizo: la misma ficha, con una fila de cifras. */
export default function Loading() {
  return (
    <Pantalla>
      <EsqueletoDeLaFicha cifras={3} />
    </Pantalla>
  );
}

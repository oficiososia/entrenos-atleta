import { EsqueletoDeFuerza } from "@/components/fuerza-guiada/esqueleto";
import { Pantalla } from "@/components/layout/transiciones";

/** La silueta de la fuerza guiada: su ejercicio o su lista, no las tarjetas grises del grupo. */
export default function Loading() {
  return (
    <Pantalla>
      <EsqueletoDeFuerza />
    </Pantalla>
  );
}

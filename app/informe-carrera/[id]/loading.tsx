import { Pantalla } from "@/components/layout/transiciones";
import { InformeEnEspera } from "@/components/preparacion-carrera/informe-en-espera";

/** Mientras llega el informe: su portada, con el nombre de la carrera que se tocó. */
export default function Loading() {
  return (
    <Pantalla>
      <InformeEnEspera />
    </Pantalla>
  );
}

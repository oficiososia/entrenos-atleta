import { EsqueletoDeLaSemana } from "@/components/semana/pantalla";
import { Pantalla } from "@/components/layout/transiciones";

/**
 * La pantalla de la semana mientras llega: las mismas cajas, y la cabeza ya la
 * de verdad, con su nombre compartido, para que la tarjeta de «Hoy» aterrice
 * aunque los datos tarden.
 */
export default function Loading() {
  return (
    <Pantalla>
      <EsqueletoDeLaSemana />
    </Pantalla>
  );
}

import { VolverAAjustes } from "@/components/layout/volver-a-ajustes";
import { vueltaDesde, type Desde, type Vuelta } from "@/lib/avisos/destinos";

/** La vuelta de siempre de lo que cuelga de Ajustes. */
export const VUELTA_A_AJUSTES: Vuelta = { href: "/ajustes", texto: "Ajustes" };

/**
 * La vuelta de una pantalla de Ajustes a la que también se llega desde fuera
 * (Disponibilidad e Integraciones, desde «Para hacer» de Avisos): dice y lleva
 * a donde se vino, según `?desde=` y el mapa único de la app
 * (`lib/avisos/destinos.ts`). Sin `desde`, o con uno desconocido, «‹ Ajustes».
 *
 * Va en `vuelta` de `CabeceraDeAjustes`. En el `loading.tsx`, que no recibe
 * `searchParams`, su pareja es `VueltaDeLaDireccion`.
 */
export function VueltaDeAjustes({ desde }: { desde: Desde }) {
  const { href, texto } = vueltaDesde(desde) ?? VUELTA_A_AJUSTES;
  return <VolverAAjustes href={href}>{texto}</VolverAAjustes>;
}

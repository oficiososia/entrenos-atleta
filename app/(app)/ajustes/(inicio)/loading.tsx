import { AjustesEsqueleto } from "@/components/cuenta/ajustes-esqueleto";

/**
 * Silueta de /ajustes: la pantalla de verdad sin sus datos
 * (`components/cuenta/ajustes-esqueleto.tsx`).
 *
 * Vive en el grupo `(inicio)` con su página para que valga SOLO para /ajustes:
 * un `loading.tsx` en `ajustes/` cubriría también Disponibilidad, Tiempo… y
 * al entrar en ellas saldría la silueta de esta pantalla.
 */
export default function Loading() {
  return <AjustesEsqueleto />;
}

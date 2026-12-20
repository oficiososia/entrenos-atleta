/**
 * El logo de la MARCA DE ESTE DESPLIEGUE (`NEXT_PUBLIC_MARCA`, ver `marcas/`).
 * Es lo que usan las pantallas; `nexo-logo.tsx` es solo el dibujo de Nexo.
 */
import { marca } from "@/marcas";
import { LOGOS, type PropsDeLogo, type PropsDeSimbolo } from "@/marcas/logos";

function logos() {
  const l = LOGOS[marca.id];
  if (!l) throw new Error(`La marca "${marca.id}" no tiene logo en marcas/logos.tsx.`);
  return l;
}

/** El logotipo (símbolo + nombre). `size` = cuerpo de letra en px. */
export function LogoDeMarca(props: PropsDeLogo) {
  const { Logo } = logos();
  return <Logo {...props} />;
}

/** El símbolo solo. `size` = lado en px. */
export function SimboloDeMarca(props: PropsDeSimbolo) {
  const { Simbolo } = logos();
  return <Simbolo {...props} />;
}

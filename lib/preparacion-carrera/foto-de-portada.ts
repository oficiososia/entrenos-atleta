// ESPEJO de entrenos-online/lib/preparacion-carrera/fotos-de-la-guia.ts — adaptado: solo la portada, con su tipo (Nexo no tiene la guía).
/**
 * LA FOTO DE LA PORTADA de una carrera, la MISMA que pinta la guía del
 * entrenador (`fotos-de-la-guia.ts` allí; GUIA-CARRERA.md §6 bis): de
 * `fotos-de-la-guia.json` (copia de allí, la vigila `npm run espejo:check`),
 * SOLO Wikimedia Commons con licencia libre, con su crédito (lo pide la
 * licencia). LA REGLA: la foto es DEL SITIO de la carrera o no hay foto (la
 * pantalla pinta entonces su cielo, sin foto de otro sitio).
 *
 * La lee la página pública de «Preparar carrera» (`app/preparar/[carrera]`):
 * la cabecera del formulario. Puro.
 */
import manifiesto from "./fotos-de-la-guia.json";

/** Una foto de banco libre, con lo que pide su licencia. */
export interface FotoDePortada {
  /** La miniatura pública de Commons (`https://…`). */
  src: string;
  autor: string;
  licencia: string;
  licencia_url: string | null;
  /** La página de la foto en su banco. */
  origen_url: string;
  titulo: string | null;
}

interface ManifiestoDeFotos {
  lugares: Record<string, { nombre: string; fotos: string[] }>;
  carreras: Record<string, string>;
  creditos: Record<string, FotoDePortada>;
}

const FOTOS = manifiesto as unknown as ManifiestoDeFotos;

/** La primera foto del lugar de la carrera (la de la portada de su guía); null si no tiene. */
export function fotoDePortada(clave: string, m: ManifiestoDeFotos = FOTOS): FotoDePortada | null {
  const lugar = m.carreras[clave];
  const titulo = lugar ? m.lugares[lugar]?.fotos[0] : undefined;
  const foto = titulo ? m.creditos[titulo] : undefined;
  return foto && /^https:\/\//.test(foto.src) ? foto : null;
}

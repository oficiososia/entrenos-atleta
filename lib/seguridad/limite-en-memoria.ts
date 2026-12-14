/**
 * EL TOPE EN MEMORIA de Nexo: cuántas veces puede hacer algo una misma CLAVE
 * (la huella de una IP, el id de un atleta; nunca la IP en claro) en una
 * ventana deslizante, en la memoria de ESTA instancia. En Vercel cada instancia
 * lleva el suyo: frena a un usuario o un bot insistente, no a uno repartido;
 * lo que tiene que ser exacto (gasto de IA del chat, envíos del formulario) lo
 * cuenta la BASE.
 *
 * Puro. Lo usan `lib/preparacion-carrera/hotel-del-formulario.ts`, `limite-servicios-externos.ts`
 * (`limiteDeBusquedasPorIp`) y el buscador con IA de «Dónde entrenar»
 * (`app/(app)/donde-entrenar/acciones-busqueda.ts`).
 */

/** Claves que se recuerdan como mucho (las más viejas se olvidan antes): la memoria no crece sin fin. */
export const CLAVES_MAXIMAS = 5_000;

export interface LimiteEnMemoria {
  /** Cuenta el intento si cabe; `false` si esa clave ya llegó al tope en la ventana. */
  permitir(clave: string, ahoraMs: number): boolean;
}

export function limiteEnMemoria(maximo: number, ventanaMs: number, clavesMaximas = CLAVES_MAXIMAS): LimiteEnMemoria {
  const vistas = new Map<string, number[]>();
  return {
    permitir(clave: string, ahoraMs: number): boolean {
      const recientes = (vistas.get(clave) ?? []).filter((t) => ahoraMs - t < ventanaMs);
      if (recientes.length >= maximo) {
        vistas.set(clave, recientes);
        return false;
      }
      recientes.push(ahoraMs);
      vistas.delete(clave);
      vistas.set(clave, recientes);
      if (vistas.size > clavesMaximas) vistas.delete(vistas.keys().next().value!);
      return true;
    },
  };
}

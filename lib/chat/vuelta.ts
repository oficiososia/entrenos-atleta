/**
 * A DÓNDE VUELVE UNA CONVERSACIÓN según el `?desde=` con que se abrió.
 *
 * PROVISIONAL, y a propósito pequeño. El mapa único de `?desde=` es
 * `vueltaDesde` de `lib/avisos/destinos.ts`, que llega a main con la pantalla
 * de Avisos (rama `claude/avisos-nuevo-…`). Esto tiene SU MISMA FORMA (misma
 * entrada, mismo `{ href, texto } | null`) para que al integrar sea cambiar
 * una línea en cada página:
 *
 *   const vuelta = vueltaDesde(desde) ?? { href: "/", texto: "Hoy" };
 *
 * y llevar «mensajes» a aquel mapa (o dejarlo aquí delante: `vueltaDesde(desde)
 * ?? vueltaAlChatDesde(desde) ?? …`). No se añaden orígenes aquí.
 *
 * Como allí: de la dirección no sale nunca un `href`; un valor repetido o que
 * no se conoce es `null` y la pantalla pinta su vuelta de siempre.
 */

export interface Vuelta {
  readonly href: string;
  readonly texto: string;
}

export type Desde = string | readonly string[] | null | undefined;

const VUELTAS: Readonly<Record<string, Vuelta>> = {
  /** La lista «Mensajes» de Grupo (`components/chat/lista-de-conversaciones.tsx`). */
  mensajes: { href: "/grupo/mensajes", texto: "Mensajes" },
  /** Un aviso (`conOrigen` de `lib/avisos/destinos.ts` pone `?desde=avisos`). */
  avisos: { href: "/avisos", texto: "Avisos" },
};

export function vueltaAlChatDesde(desde: Desde): Vuelta | null {
  return typeof desde === "string" && Object.hasOwn(VUELTAS, desde) ? VUELTAS[desde] : null;
}

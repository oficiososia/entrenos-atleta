/**
 * LAS CABECERAS DE SEGURIDAD de Nexo, las que sirve `next.config.ts`
 * (`headers()`). Origen: entrenos-online/docs/specs/preparar-carrera/
 * SEGURIDAD-FORMULARIO.md S-10. Antes no había ninguna: el formulario público
 * se podía meter en un iframe ajeno y hacer marcar la casilla comercial con
 * engaño (clickjacking). Puro.
 *
 * Lo que NO lleva todavía: una CSP de scripts (`script-src` con nonce): pide
 * renderizar todo en dinámico y probar cada pantalla; va en un paso aparte.
 * `form-action 'self'`: los formularios solo envían a Nexo (las server actions
 * son del mismo origen; ninguna acción de Nexo redirige fuera).
 */

export interface Cabecera {
  key: string;
  value: string;
}

/** Para TODAS las rutas. */
export const CABECERAS_DE_SEGURIDAD: readonly Cabecera[] = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  // Los navegadores viejos que no leen `frame-ancestors`.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // Solo lo que Nexo usa: el micrófono del dictado (coach-chat) y el GPS (tiempo, «Dónde entrenar»).
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self), payment=(), usb=(), browsing-topics=()" },
];

/**
 * Además, en la página pública y su API: la ficha va en la URL y no debe salir en ningún Referer (S-09).
 * Y NADA de ahí entra en un buscador ni en su caché (6-dic, copia y rastreo): cada página ya
 * llevaba su `noindex` en los metadatos, pero las imágenes (`dia.png`, la historia, el carrusel)
 * y las respuestas de la API no tienen dónde ponerlo; la cabecera vale para todo. No toca a las
 * vistas previas al compartir (WhatsApp, Instagram): esas no indexan.
 */
export const CABECERAS_DE_LA_PAGINA_PUBLICA: readonly Cabecera[] = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

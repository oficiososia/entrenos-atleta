/**
 * marcar-leido.ts — el comentario de tu entrenador, leído DONDE VIVE.
 *
 * Tocar en «Avisos» un comentario en una sesión (o «Leer todo») lo marca leído
 * en el chat (`POST /api/avisos/leido`), para que su globo deje de contarlo:
 * el mismo comentario no cuenta dos veces. Va con `keepalive` porque el toque
 * abre la sesión y la página se va; si falla, no pasa nada que se vea aquí (el
 * aviso ya está leído en este dispositivo) y el chat lo contará hasta abrirlo.
 */
export function marcarComentariosLeidos(sesiones: readonly string[]): void {
  if (sesiones.length === 0) return;
  try {
    void fetch("/api/avisos/leido", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sesiones }),
    }).catch(() => {});
  } catch {
    // Sin `fetch` o sin red: nada que hacer aquí.
  }
}

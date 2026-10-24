// ESPEJO de entrenos-online/lib/__stubs__/server-only.ts — idéntico. Un arreglo aquí debe llevarse allí (y al revés).
/**
 * Stub de `server-only` para Vitest.
 *
 * En producción, `import "server-only"` lanza en build si el módulo entra en el
 * bundle del cliente. En tests (Vitest / node) esa garantía no aplica: basta con
 * que el módulo exista y no haga nada. El paquete real `server-only` resuelve a
 * `index.js`, que LANZA fuera de un entorno con la condición `react-server`, así
 * que sin este stub cualquier test que importe un módulo `server-only`
 * (p. ej. lib/actividades/webhook.ts) reventaría al cargarse.
 *
 * Se activa vía el alias `server-only` en vitest.config.ts. Next.js NO usa este
 * alias (no toca vitest.config), así que la protección en build sigue activa.
 */

// No hace nada — la garantía la da Next.js en build, no Vitest.
export {}

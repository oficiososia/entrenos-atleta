import { defineConfig, devices } from "@playwright/test";

import { BASE_URL, STORAGE_STATE } from "./tests/helpers/cuenta";

/**
 * Playwright config para tests E2E de la app del atleta.
 *
 * - baseURL: http://localhost:3000 (dev server local).
 * - testDir: ./tests/e2e
 * - workers: 1 (entorno local single-dev, evita carreras en BD).
 * - Viewport por defecto: 390×844 (iPhone 14 Pro — la app es móvil).
 *
 * Auth (project dependencies):
 *   - `setup` corre tests/auth.setup.ts — verifica o regenera la sesión de la
 *     cuenta (por defecto el atleta de prueba: tests/.auth/atleta-prueba.json).
 *   - `chromium` depende de `setup` y reutiliza el storageState.
 *   - `teardown` persiste el storageState rotado por @supabase/ssr al finalizar.
 *
 * Distinción crítica manejada en auth.setup.ts:
 *   - Sin sesión / sesión expirada → aviso claro, proceso termina con código 1.
 *   - Sesión válida pero atleta no vinculado (/sin-vincular) → continúa con aviso.
 *   - Sesión viva (/calendario u otra ruta autenticada) → continúa normalmente.
 */

// La sesión: la del ATLETA DE PRUEBA (`tests/.auth/atleta-prueba.json`) por
// defecto, o `session.json` con `E2E_CUENTA=real`. Lo decide tests/helpers/cuenta.ts.

/**
 * LOS TRES ANCHOS DEL REDISEÑO
 * ────────────────────────────
 * La app se construyó mobile-first y hoy solo tiene chrome de móvil: barra de
 * cinco pestañas abajo, cabecera pegada arriba y una columna que se estira sin
 * tope. Antes de rediseñarla hay que poder MIRARLA a los anchos donde va a
 * vivir, y mirarla es literal: capturas de cada ruta a cada ancho.
 *
 * Los tres anchos no son redondos por capricho:
 *   ·  390×844   — iPhone 14 Pro. Es el ancho con el que está hecha la app hoy;
 *                  es la referencia contra la que se compara todo lo demás.
 *   ·  834×1112  — iPad Air en vertical. El punto donde la columna única deja de
 *                  tener sentido y todavía no cabe una barra lateral cómoda.
 *   · 1440×900   — el portátil que usa el entrenador. Es el ancho donde el daño
 *                  se ve entero: líneas de texto de 200 caracteres y una barra
 *                  de pestañas táctil ocupando el borde inferior de la pantalla.
 *
 * POR QUÉ LOS TRES FIJAN `browserName: "chromium"` Y `deviceScaleFactor: 1`
 * ────────────────────────────────────────────────────────────────────────
 * Dos decisiones que hay que explicar porque no son obvias al leerlas:
 *
 * 1) El motor. El proyecto `chromium` de más abajo hace `...devices["iPhone 14
 *    Pro"]`, y ese descriptor trae `defaultBrowserType: "webkit"`: pese al
 *    nombre, ese proyecto corre en WebKit, no en Chromium. Da igual para lo que
 *    hace hoy, pero aquí no: si `movil` renderizara en WebKit y `escritorio` en
 *    Chromium, la mitad de las diferencias entre dos capturas serían del motor
 *    de render y no del ancho, que es lo único que queremos medir. Los tres
 *    anchos nombran el motor explícitamente para que la ÚNICA variable sea el
 *    viewport.
 *
 * 2) La escala. El descriptor del iPhone trae `deviceScaleFactor: 3`, que
 *    multiplica por nueve el área del PNG y hace que una captura de página
 *    completa de /privacidad pese decenas de megas. Con escala 1 el píxel del
 *    PNG es el píxel CSS: una captura de `escritorio` mide 1440 de ancho, y
 *    comparar las tres es poner tres imágenes al lado sin hacer cuentas.
 *
 * `movil` conserva `isMobile`/`hasTouch` porque sin ellos la app no es la app:
 * las media queries de puntero grueso y el chrome táctil dejarían de aplicar.
 */
const ANCHO_COMUN = {
  browserName: "chromium" as const,
  deviceScaleFactor: 1,
  storageState: STORAGE_STATE,
};

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  workers: 1,
  reporter: process.env["CI"] ? "github" : "list",
  timeout: 60_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    video: "on-first-retry",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    // Viewport móvil por defecto — la app del atleta es mobile-first.
    viewport: { width: 390, height: 844 },
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: "teardown",
      testMatch: /auth\.teardown\.ts/,
    },
    {
      name: "chromium",
      testMatch: /e2e\/.*\.spec\.ts/,
      use: {
        ...devices["iPhone 14 Pro"],
        // Sobreescribimos el viewport de devices para mantener 390×844.
        viewport: { width: 390, height: 844 },
        storageState: STORAGE_STATE,
      },
      dependencies: ["setup"],
      teardown: "teardown",
    },

    // ── Los tres anchos del rediseño ────────────────────────────────────────
    // Comparten storageState y dependen de `setup` igual que `chromium`: la
    // sesión se verifica UNA vez y los tres la reutilizan.
    //
    // Nota sobre `chromium`: se queda exactamente como estaba. Los dos specs
    // que ya existen (health-crawl, interactions) documentan en su cabecera
    // `--project=chromium` y tests/README.md también; cambiarlo rompería esas
    // instrucciones sin ganar nada. `movil` no lo sustituye, convive con él.
    // Los specs que solo tienen sentido a un ancho concreto (las capturas del
    // rediseño) se saltan solos cuando el proyecto no es uno de estos tres —
    // la decisión vive en el propio spec, no aquí, para que este fichero no
    // tenga que enterarse de qué specs existen.
    {
      name: "movil",
      testMatch: /e2e\/.*\.spec\.ts/,
      use: {
        ...ANCHO_COMUN,
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
      dependencies: ["setup"],
      teardown: "teardown",
    },
    {
      name: "tablet",
      testMatch: /e2e\/.*\.spec\.ts/,
      use: {
        ...ANCHO_COMUN,
        viewport: { width: 834, height: 1112 },
        // La tablet tiene pantalla táctil pero NO es "móvil" para el navegador:
        // `isMobile` fuerza el viewport meta y el scroll de móvil, que es
        // justo lo que queremos dejar de asumir a este ancho.
        hasTouch: true,
      },
      dependencies: ["setup"],
      teardown: "teardown",
    },
    {
      name: "escritorio",
      testMatch: /e2e\/.*\.spec\.ts/,
      use: {
        ...ANCHO_COMUN,
        viewport: { width: 1440, height: 900 },
      },
      dependencies: ["setup"],
      teardown: "teardown",
    },
  ],
  webServer: {
    command: "npm run dev",
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

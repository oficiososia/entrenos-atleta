import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

/**
 * Playwright config para tests E2E de la app del atleta.
 *
 * - baseURL: http://localhost:3000 (dev server local).
 * - testDir: ./tests/e2e
 * - workers: 1 (entorno local single-dev, evita carreras en BD).
 * - Viewport por defecto: 390×844 (iPhone 14 Pro — la app es móvil).
 *
 * Auth (project dependencies):
 *   - `setup` corre tests/auth.setup.ts — verifica o regenera session.json.
 *   - `chromium` depende de `setup` y reutiliza el storageState.
 *   - `teardown` persiste el storageState rotado por @supabase/ssr al finalizar.
 *
 * Distinción crítica manejada en auth.setup.ts:
 *   - Sin sesión / sesión expirada → aviso claro, proceso termina con código 1.
 *   - Sesión válida pero atleta no vinculado (/sin-vincular) → continúa con aviso.
 *   - Sesión viva (/calendario u otra ruta autenticada) → continúa normalmente.
 */

const STORAGE_STATE = path.resolve(
  process.cwd(),
  "tests",
  ".auth",
  "session.json",
);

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
    baseURL: process.env["E2E_BASE_URL"] ?? "http://localhost:3000",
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
  ],
  webServer: {
    command: "npm run dev",
    url: process.env["E2E_BASE_URL"] ?? "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

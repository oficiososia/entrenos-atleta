import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Vitest config para unit tests puros (sin Next, sin server real).
 *
 * Espejo de la config del repo hermano (entrenos-online), recortada a lo que
 * hoy testeamos en entrenos-atleta:
 * - Entorno `node`: los tests actuales son funciones puras (totals, match) y un
 *   handler de webhook con TODO mockeado; no tocan `window`/DOM, así que no hace
 *   falta jsdom ni @vitejs/plugin-react. Si más adelante se testea UI (React),
 *   añadir jsdom + @vitejs/plugin-react + @testing-library.
 * - Alias `@/` a la raíz (consistente con tsconfig.json `paths`).
 * - Alias `server-only` → stub vacío para poder importar módulos server-only en
 *   tests sin que el paquete real lance (Next lo hace cumplir en build, no aquí).
 * - Solo tests colocados `*.test.ts(x)` bajo lib/ app/ components/.
 */
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: [
      "lib/**/*.test.ts",
      "lib/**/*.test.tsx",
      "app/**/*.test.ts",
      "app/**/*.test.tsx",
      "components/**/*.test.ts",
      "components/**/*.test.tsx",
      "marcas/**/*.test.ts",
    ],
    exclude: ["node_modules", ".next"],
    css: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // Stub de "server-only" para tests (Next lo hace cumplir en build).
      "server-only": path.resolve(__dirname, "lib/__stubs__/server-only.ts"),
    },
  },
});

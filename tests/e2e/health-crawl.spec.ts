import { test } from "@playwright/test";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * health-crawl — recorrido de salud de todas las rutas de la app del atleta.
 *
 * No prueba comportamiento: prueba que NADA GRITA. Recorre cada ruta con la
 * sesión pre-grabada y captura lo que un dev vería con las DevTools abiertas:
 *
 *   - `pageerror`  → excepciones no capturadas (lo más grave: algo se rompió)
 *   - `console`    → errores/avisos de React (hydration mismatch, keys, act…)
 *   - `response`   → peticiones ≥ 400 (RSC payloads, APIs, imágenes rotas)
 *
 * Escribe un informe JSON en tests/reports/health-crawl.json con:
 *   { timestamp, results: [{ route, status, consoleErrors, httpErrors, finalUrl }] }
 *
 * Correr:
 *   npx playwright test tests/e2e/health-crawl.spec.ts --project=chromium
 */

const ROUTES = [
  "/",
  "/calendario",
  "/calendario/dia/2026-08-08",
  "/coach",
  "/grupo",
  "/analitica",
  "/zonas",
  "/objetivos",
  "/ajustes",
  "/integraciones",
  "/actividades",
];

/** Ruido conocido que no es un fallo de la app (extensiones, HMR de dev). */
const IGNORE = [
  /Download the React DevTools/i,
  /\[Fast Refresh\]/i,
  /react-devtools/i,
  /webpack-hmr|_next\/static\/webpack/i,
];

interface RouteResult {
  route: string;
  /** "ok" = llegó sin redirección, "redirected" = fue a otra URL, "error" = navegación falló */
  status: "ok" | "redirected" | "error";
  finalUrl: string;
  consoleErrors: string[];
  httpErrors: string[];
}

interface Report {
  timestamp: string;
  results: RouteResult[];
}

test.describe("health crawl — recorrido de salud", () => {
  test("recorre todas las rutas y recoge lo que grita", async ({ page, baseURL }) => {
    test.setTimeout(10 * 60_000); // el dev server compila bajo demanda

    const results: RouteResult[] = [];
    let consoleErrors: string[] = [];
    let httpErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() !== "error" && msg.type() !== "warning") return;
      const detail = `[${msg.type()}] ${msg.text()}`;
      if (IGNORE.some((r) => r.test(detail))) return;
      consoleErrors.push(detail);
    });

    page.on("pageerror", (err) => {
      const detail = `pageerror: ${err.name}: ${err.message}`;
      if (IGNORE.some((r) => r.test(detail))) return;
      consoleErrors.push(detail);
    });

    page.on("response", (res) => {
      if (res.status() < 400) return;
      const url = res.url();
      if (IGNORE.some((r) => r.test(url))) return;
      httpErrors.push(`${res.status()} ${res.request().method()} ${url}`);
    });

    for (const route of ROUTES) {
      // Resetear acumuladores para esta ruta.
      consoleErrors = [];
      httpErrors = [];

      // Re-registrar listeners con closures actualizados después de cada reset.
      // (Los listeners globales ya están registrados arriba — los arrays se
      // reinician, los listeners no necesitan volver a registrarse.)

      let status: RouteResult["status"] = "ok";
      let finalUrl = route;

      try {
        await page.goto(route, {
          waitUntil: "domcontentloaded",
          timeout: 90_000,
        });
        // Dar tiempo a hydration y fetches iniciales.
        await page.waitForTimeout(2_500);

        const resolvedUrl = page.url();
        finalUrl = resolvedUrl;

        // Detectar redirección.
        try {
          const resolved = new URL(resolvedUrl);
          const original = new URL(route, baseURL ?? "http://localhost:3000");
          if (resolved.pathname !== original.pathname) {
            status = "redirected";
          }
        } catch {
          status = "redirected";
        }
      } catch (e) {
        status = "error";
        consoleErrors.push(`NAVEGACIÓN FALLÓ: ${(e as Error).message.split("\n")[0]}`);
      }

      results.push({
        route,
        status,
        finalUrl,
        consoleErrors: [...consoleErrors],
        httpErrors: [...httpErrors],
      });
    }

    // ── Escribir el informe ──────────────────────────────────────────────────
    const report: Report = {
      timestamp: new Date().toISOString(),
      results,
    };

    const outDir = path.resolve(process.cwd(), "tests", "reports");
    await fs.mkdir(outDir, { recursive: true });
    const outPath = path.join(outDir, "health-crawl.json");
    await fs.writeFile(outPath, JSON.stringify(report, null, 2), "utf8");

    // ── Resumen por consola ──────────────────────────────────────────────────
    const totalConsole = results.reduce(
      (acc, r) => acc + r.consoleErrors.length,
      0,
    );
    const totalHttp = results.reduce(
      (acc, r) => acc + r.httpErrors.length,
      0,
    );
    const redirected = results.filter((r) => r.status === "redirected");
    const errors = results.filter((r) => r.status === "error");

    console.log("\n=== HEALTH CRAWL ===");
    console.log(`  Rutas visitadas: ${results.length}`);
    console.log(`  Redirigidas:     ${redirected.length}`);
    console.log(`  Errores de nav:  ${errors.length}`);
    console.log(`  Errores consola: ${totalConsole}`);
    console.log(`  Errores HTTP:    ${totalHttp}`);

    if (redirected.length > 0) {
      console.log("\n  Redirecciones:");
      for (const r of redirected) {
        console.log(`    ${r.route} → ${r.finalUrl}`);
      }
    }

    if (totalConsole + totalHttp > 0) {
      console.log("\n  Hallazgos por ruta:");
      for (const r of results) {
        const n = r.consoleErrors.length + r.httpErrors.length;
        if (n === 0) continue;
        console.log(`    ${String(n).padStart(3)}  ${r.route}`);
        for (const e of r.consoleErrors) console.log(`         console: ${e}`);
        for (const e of r.httpErrors) console.log(`         http:    ${e}`);
      }
    }

    console.log(`\n  Informe: ${outPath}\n`);
  });
});

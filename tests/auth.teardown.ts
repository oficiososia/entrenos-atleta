/**
 * Auth teardown — persiste el storageState refrescado al terminar cada run.
 *
 * POR QUÉ EXISTE ESTE FICHERO
 * ───────────────────────────
 * @supabase/ssr rota el refresh token en cada respuesta que lo necesita. Cuando
 * el servidor responde con Set-Cookie nuevas, el navegador de Playwright las
 * almacena en el contexto activo — PERO tests/.auth/session.json sigue con las
 * cookies viejas, que Supabase ya ha revocado. El siguiente run arranca con una
 * sesión muerta y todo lo que falla parece un bug de la app.
 *
 * La solución: al TERMINAR un run con sesión viva, navegar al servidor con las
 * cookies actuales (que pueden ser distintas a las del fichero) y guardar el
 * storageState resultante. Así session.json siempre contiene el token más reciente.
 *
 * ESCRITURA ATÓMICA (tmp → rename):
 * rename(2) es atómico en NTFS (misma unidad) y en POSIX. Dos runs simultáneos
 * que lleguen aquí a la vez producen dos tmp distintos; uno de los rename gana
 * y el resultado es siempre un JSON completo y válido. Nunca se deja el fichero
 * a medias entre un writeFile y un close.
 *
 * NUNCA se escribe si no hay cookies sb-*: si la sesión murió durante el run,
 * el fichero existente (aunque caducado) es más útil que un JSON vacío.
 */

import { test as teardown, chromium } from "@playwright/test";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";

// La cuenta (y su fichero de sesión) la decide tests/helpers/cuenta.ts; los
// mensajes de abajo dicen «session.json» por historia: es el fichero de ESA cuenta.
import { AUTH_DIR, BASE_URL, STORAGE_STATE, conMarcaDeNavegador } from "./helpers/cuenta";

function hasSbCookies(state: { cookies?: Array<{ name: string }> }): boolean {
  return (
    Array.isArray(state.cookies) &&
    state.cookies.some((c) => c.name.startsWith("sb-"))
  );
}

teardown("persist refreshed session", async () => {
  // ── 1) Lanzar un browser efímero con el storageState actual ──────────────
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    console.warn(
      `[auth.teardown] ⚠ No se pudo lanzar Chromium — session.json NO actualizado.\n` +
        `  Detalle: ${(err as Error).message}`,
    );
    return;
  }

  let freshState: { cookies: Array<unknown>; origins: Array<unknown> };

  try {
    const context = await browser.newContext({
      storageState: STORAGE_STATE,
      baseURL: BASE_URL,
    });
    const page = await context.newPage();

    let navigationOk = false;
    try {
      await page.goto("/calendario", {
        waitUntil: "commit",
        timeout: 120_000,
      });
      navigationOk = true;
    } catch (err) {
      const msg = (err as Error).message;
      if (
        msg.includes("ERR_CONNECTION_REFUSED") ||
        msg.includes("ECONNREFUSED") ||
        msg.includes("ERR_NAME_NOT_RESOLVED")
      ) {
        console.warn(
          `[auth.teardown] ⚠ Dev server (${BASE_URL}) no responde — session.json NO actualizado.`,
        );
      } else {
        console.warn(
          `[auth.teardown] ⚠ Navegación a /calendario falló (${msg}) — ` +
            `session.json NO actualizado (estado resultante no verificable).`,
        );
      }
    }

    // Si navegamos pero aterrizamos en /login → sesión murió durante el run.
    const finalUrl = page.url();
    let landedOnLogin = false;
    try {
      landedOnLogin =
        navigationOk && new URL(finalUrl).pathname.startsWith("/login");
    } catch {
      // URL inválida — tratar como no verificable.
    }

    if (landedOnLogin) {
      console.warn(
        "[auth.teardown] ⚠ La navegación de cierre acabó en /login — la sesión\n" +
          "  murió durante el run. session.json NO actualizado; el próximo\n" +
          "  'npx playwright test --project=setup' debe re-loguear.",
      );
    }

    freshState =
      navigationOk && !landedOnLogin
        ? ((await context.storageState()) as typeof freshState)
        : { cookies: [], origins: [] };

    await context.close();
  } finally {
    await browser.close();
  }

  // ── 2) Validar antes de escribir ──────────────────────────────────────────
  if (!hasSbCookies(freshState as { cookies?: Array<{ name: string }> })) {
    console.warn(
      "[auth.teardown] ⚠ El storageState capturado NO contiene cookies sb-*.\n" +
        "  Motivo probable: la sesión murió durante el run.\n" +
        "  session.json NO ha sido sobrescrito — conserva el estado anterior.\n" +
        "  Acción: regenera la sesión con 'npx playwright codegen --save-storage=tests/.auth/session.json http://localhost:3000/login'",
    );
    return;
  }

  // ── 3) Escritura atómica: tmp → rename ────────────────────────────────────
  const tmpPath = path.join(
    os.tmpdir(),
    `session-${process.pid}-${Date.now()}.json.tmp`,
  );

  try {
    await fs.mkdir(AUTH_DIR, { recursive: true });
    // Con la marca de «Seguir en el navegador»: la puerta de instalar no tapa la app.
    const conMarca = conMarcaDeNavegador(freshState as Parameters<typeof conMarcaDeNavegador>[0]);
    await fs.writeFile(tmpPath, JSON.stringify(conMarca, null, 2), "utf8");

    // Verificación de integridad antes de reemplazar el fichero de destino.
    const written = JSON.parse(await fs.readFile(tmpPath, "utf8")) as {
      cookies?: Array<{ name: string }>;
    };
    if (!hasSbCookies(written)) {
      throw new Error("El tmp escrito no supera la validación de cookies sb-*");
    }

    await fs.rename(tmpPath, STORAGE_STATE);

    const sbCount = written.cookies!.filter((c) =>
      c.name.startsWith("sb-"),
    ).length;
    console.log(
      `[auth.teardown] ✓ session.json actualizado con el storageState refrescado ` +
        `(${sbCount} cookie(s) sb-*). La próxima ejecución arrancará con tokens frescos.`,
    );
  } catch (err) {
    try {
      await fs.unlink(tmpPath);
    } catch {
      /* ignorar */
    }
    console.error(
      `[auth.teardown] ✗ No se pudo persistir el storageState:\n  ${(err as Error).message}\n` +
        `  session.json NO ha sido modificado.`,
    );
  }
});

import { test as setup, chromium } from "@playwright/test";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Auth setup (project dependency de Playwright).
 *
 * Estrategia: verificación ACTIVA del storageState pre-grabado.
 *
 * La app del atleta tiene tres estados posibles para una sesión:
 *
 *   1. Sin sesión / expirada → el middleware redirige a /login.
 *   2. Sesión válida, atleta NO vinculado → redirige a /sin-vincular.
 *      (requireAthlete: usuario autenticado pero sin fila en athletes).
 *   3. Sesión válida, atleta vinculado → llega a /calendario (o queda allí).
 *
 * La distinción entre 1 y 2 es CRÍTICA: /sin-vincular es una sesión viva
 * con la cuenta correcta; /login es sesión muerta o inexistente. Tratarlos
 * igual haría que el setup bloqueara runs válidos de cuentas de prueba
 * sin enlazar.
 *
 * Si la sesión está expirada/ausente Y hay credenciales en el entorno
 * (ATHLETE_EMAIL / ATHLETE_PASSWORD), se intenta re-login automático.
 * Si no hay credenciales, se imprime un mensaje exacto de qué hacer y se
 * termina el proceso con código 1 (para que el error sea visible, no silencioso).
 *
 * Rotación de tokens (@supabase/ssr):
 * El middleware SSR llama a supabase.auth.getUser() en cada request. Si el
 * access token había caducado, lo refresca y ROTA el refresh token. El probe
 * efímero persiste el storageState ANTES de cerrar el contexto para que
 * session.json refleje los tokens frescos — sin esto, el fichero quedaría
 * con un refresh token que Supabase ya invalidó.
 */

const BASE_URL = process.env["E2E_BASE_URL"] ?? "http://localhost:3000";
const AUTH_DIR = path.resolve(process.cwd(), "tests", ".auth");
export const STORAGE_STATE = path.join(AUTH_DIR, "session.json");

const PROBE_TIMEOUT_MS = 120_000;
const RELOGIN_TIMEOUT_MS = 120_000;

/** Credenciales de CI: ATHLETE_EMAIL + ATHLETE_PASSWORD */
function getCredentialsFromEnv(): { email: string; password: string } | null {
  const email = process.env["ATHLETE_EMAIL"];
  const password = process.env["ATHLETE_PASSWORD"];
  if (email && password) return { email, password };
  return null;
}

async function writeEmptyState(): Promise<void> {
  await fs.mkdir(AUTH_DIR, { recursive: true });
  await fs.writeFile(
    STORAGE_STATE,
    JSON.stringify({ cookies: [], origins: [] }, null, 2),
    "utf8",
  );
}

/** Devuelve true si session.json existe y contiene al menos una cookie sb-*. */
async function hasSbCookies(): Promise<boolean> {
  try {
    const raw = await fs.readFile(STORAGE_STATE, "utf8");
    const parsed = JSON.parse(raw) as { cookies?: Array<{ name: string }> };
    return (
      Array.isArray(parsed.cookies) &&
      parsed.cookies.length > 0 &&
      parsed.cookies.some((c) => c.name.startsWith("sb-"))
    );
  } catch {
    return false;
  }
}

type ProbeResult =
  | { status: "alive" }
  | { status: "unlinked" }   // sesión válida pero atleta sin vincular
  | { status: "expired" }
  | { status: "server-unreachable"; error: string };

/**
 * Lanza un browser headless efímero con el storageState pre-grabado y navega
 * a /calendario. Clasifica el destino final en uno de los cuatro estados.
 *
 * SIEMPRE persiste el storageState del contexto efímero a disco si el servidor
 * respondió — necesario porque la navegación puede haber rotado el refresh token.
 */
async function probeStorageState(): Promise<ProbeResult> {
  if (!(await hasSbCookies())) {
    return { status: "expired" };
  }

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (err) {
    return {
      status: "server-unreachable",
      error: `No se pudo lanzar Chromium: ${(err as Error).message}`,
    };
  }

  try {
    const context = await browser.newContext({
      storageState: STORAGE_STATE,
      baseURL: BASE_URL,
    });
    const page = await context.newPage();

    let finalUrl: string | null = null;
    let serverError: string | null = null;

    try {
      const response = await page.goto("/calendario", {
        waitUntil: "commit",
        timeout: PROBE_TIMEOUT_MS,
      });
      finalUrl = page.url();

      if (response === null) {
        serverError = "goto() devolvió null (navegación abortada)";
      } else {
        // Persistir storageState ANTES de cerrar — puede haber rotado el token.
        try {
          await context.storageState({ path: STORAGE_STATE });
        } catch (persistErr) {
          console.warn(
            `[auth.setup] ⚠ No se pudo volcar el storageState del probe: ${(persistErr as Error).message}`,
          );
        }
      }
    } catch (err) {
      const msg = (err as Error).message;
      if (
        msg.includes("ERR_CONNECTION_REFUSED") ||
        msg.includes("ECONNREFUSED") ||
        msg.includes("ERR_NAME_NOT_RESOLVED") ||
        msg.includes("NS_ERROR_CONNECTION_REFUSED")
      ) {
        return {
          status: "server-unreachable",
          error: `El dev server (${BASE_URL}) no responde. Levanta 'npm run dev' antes de correr los tests.`,
        };
      }
      return {
        status: "server-unreachable",
        error: `Error al probar la sesión contra /calendario: ${msg}`,
      };
    } finally {
      await context.close();
    }

    if (serverError) {
      return { status: "server-unreachable", error: serverError };
    }

    const url = new URL(finalUrl ?? BASE_URL);

    if (url.pathname.startsWith("/login")) {
      return { status: "expired" };
    }

    // Sesión válida pero la cuenta no está vinculada a ningún atleta.
    // requireAthlete() redirige aquí cuando hay user pero no fila en athletes.
    if (url.pathname.startsWith("/sin-vincular")) {
      return { status: "unlinked" };
    }

    return { status: "alive" };
  } finally {
    await browser.close();
  }
}

setup("authenticate", async ({ page }) => {
  const creds = getCredentialsFromEnv();

  // ── 1) Verificar la sesión pre-grabada ────────────────────────────────────
  const probe = await probeStorageState();

  if (probe.status === "alive") {
    console.log(
      "[auth.setup] ✓ Sesión pre-grabada VÁLIDA — aterriza en /calendario.\n" +
        "  Se reutiliza tests/.auth/session.json.",
    );
    setup.skip(true, "Sesión pre-grabada activa: se reutiliza session.json.");
    return;
  }

  if (probe.status === "unlinked") {
    // La sesión es VÁLIDA — el usuario está autenticado. La cuenta simplemente
    // no está vinculada a un atleta en esta instancia. Los tests pueden correr
    // (se autenticarán), aunque las rutas que requieren datos de atleta pueden
    // ver estado vacío o redirigir a /sin-vincular.
    console.log(
      "[auth.setup] ✓ Sesión pre-grabada VÁLIDA (atleta no vinculado).\n" +
        "  La app redirigió a /sin-vincular — el usuario está autenticado pero\n" +
        "  no tiene fila en la tabla athletes. Los tests arrancan con sesión viva.\n" +
        "  Nota: las rutas que usan requireAthlete() redirigirán a /sin-vincular.",
    );
    setup.skip(true, "Sesión válida (cuenta no vinculada): session.json reutilizable.");
    return;
  }

  if (probe.status === "server-unreachable") {
    throw new Error(
      `[auth.setup] ✗ IMPOSIBLE VERIFICAR LA SESIÓN — el dev server no responde.\n` +
        `  Detalle: ${probe.error}\n` +
        `  Acción: levanta 'npm run dev' y vuelve a correr los tests.\n` +
        `  NOTA: session.json NO ha sido modificado.`,
    );
  }

  // probe.status === "expired"
  console.warn(
    "[auth.setup] ⚠ La sesión pre-grabada en tests/.auth/session.json HA CADUCADO\n" +
      "  (o no existe / está vacía). Intentando re-login…",
  );

  // ── 2) Sin credenciales y sesión expirada → aviso exacto de qué hacer ─────
  if (!creds) {
    await writeEmptyState();
    console.error(
      "\n" +
        "╔═══════════════════════════════════════════════════════════════╗\n" +
        "║  [auth.setup] ✗  SESIÓN EXPIRADA — ACCIÓN REQUERIDA          ║\n" +
        "╠═══════════════════════════════════════════════════════════════╣\n" +
        "║                                                               ║\n" +
        "║  tests/.auth/session.json ha expirado (o no existe) y        ║\n" +
        "║  no hay credenciales en el entorno para regenerarla.          ║\n" +
        "║                                                               ║\n" +
        "║  Opciones:                                                    ║\n" +
        "║                                                               ║\n" +
        "║  A) Grabar una sesión manualmente (recomendado):              ║\n" +
        "║     1. Levanta el dev server: npm run dev                     ║\n" +
        "║     2. Graba la sesión:                                       ║\n" +
        "║        npx playwright codegen --save-storage=tests/.auth/session.json http://localhost:3000/login\n" +
        "║     3. Inicia sesión en el navegador que abre Playwright.     ║\n" +
        "║     4. Cierra la ventana — session.json se guarda sólo.       ║\n" +
        "║                                                               ║\n" +
        "║  B) Credenciales en entorno (CI):                             ║\n" +
        "║     Crea el fichero .env.test con:                            ║\n" +
        "║       ATHLETE_EMAIL=tu@email.com                              ║\n" +
        "║       ATHLETE_PASSWORD=tu_contraseña                          ║\n" +
        "║     Luego vuelve a correr los tests.                          ║\n" +
        "║                                                               ║\n" +
        "╚═══════════════════════════════════════════════════════════════╝\n",
    );
    process.exit(1);
  }

  // ── 3) Intentar re-login con las credenciales del entorno ─────────────────
  console.log(
    `[auth.setup] Intentando re-login con ATHLETE_EMAIL (${creds.email})…`,
  );

  await page.goto("/login");

  // Esperar a que el formulario de login esté disponible.
  const emailInput = page.getByLabel(/email/i);
  await emailInput.waitFor({ state: "visible", timeout: 15_000 });

  await emailInput.fill(creds.email);
  await page.getByLabel(/contrase[ñn]a|password/i).fill(creds.password);
  await page.getByRole("button", { name: /entrar|iniciar|login|acceder/i }).click();

  let reloginOk = false;
  try {
    await page.waitForURL(
      (url) =>
        !url.pathname.startsWith("/login"),
      {
        timeout: RELOGIN_TIMEOUT_MS,
        waitUntil: "commit",
      },
    );
    reloginOk = true;
  } catch {
    // El form no redirigió en el tiempo límite.
  }

  if (!reloginOk) {
    throw new Error(
      "[auth.setup] ✗ SESIÓN EXPIRADA y re-login FALLIDO.\n" +
        `  La sesión pre-grabada expiró. Se intentó re-login con ${creds.email}\n` +
        `  pero el form no redirigió fuera de /login en ${RELOGIN_TIMEOUT_MS / 1000}s.\n` +
        "  Qué hacer:\n" +
        "    1. Verifica que ATHLETE_EMAIL / ATHLETE_PASSWORD son correctos.\n" +
        "    2. O graba session.json manualmente:\n" +
        "       npx playwright codegen --save-storage=tests/.auth/session.json http://localhost:3000/login\n" +
        "  NOTA: tests/.auth/session.json NO ha sido sobrescrito.",
    );
  }

  // ── 4) Persistir el storageState ──────────────────────────────────────────
  await fs.mkdir(AUTH_DIR, { recursive: true });
  await page.context().storageState({ path: STORAGE_STATE });

  const finalPath = page.url();
  const isUnlinked = new URL(finalPath).pathname.startsWith("/sin-vincular");
  if (isUnlinked) {
    console.log(
      "[auth.setup] ✓ Re-login exitoso — cuenta no vinculada (/sin-vincular).\n" +
        "  tests/.auth/session.json actualizado.",
    );
  } else {
    console.log(
      "[auth.setup] ✓ Re-login exitoso. tests/.auth/session.json actualizado.",
    );
  }
});

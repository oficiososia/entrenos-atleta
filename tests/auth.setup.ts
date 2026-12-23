import { test as setup, chromium, type BrowserContext } from "@playwright/test";
import { promises as fs } from "node:fs";

import { CLAVE_TUTORIAL_VISTO } from "../components/bienvenida/tutorial-estado";
import {
  AUTH_DIR,
  BASE_URL,
  CUENTA,
  NOMBRE_DEL_STORAGE,
  STORAGE_STATE,
  VARIABLES_DE_LA_CUENTA,
  credencialesDeLaCuenta,
} from "./helpers/cuenta";

/**
 * Auth setup (project dependency de Playwright).
 *
 * QUÉ CUENTA: la decide `tests/helpers/cuenta.ts`. Por defecto el ATLETA DE
 * PRUEBA (`tests/.auth/atleta-prueba.json`, credenciales
 * `E2E_TEST_ATHLETE_EMAIL` / `E2E_TEST_ATHLETE_PASSWORD` de `.env.local`); con
 * `E2E_CUENTA=real`, la sesión histórica `tests/.auth/session.json`.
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
 * Si la sesión está expirada/ausente Y hay credenciales de la cuenta (ver
 * arriba), se intenta re-login automático. Si no las hay, se imprime un
 * mensaje exacto de qué hacer y se termina el proceso con código 1 (para que
 * el error sea visible, no silencioso).
 *
 * Rotación de tokens (@supabase/ssr):
 * El middleware SSR llama a supabase.auth.getUser() en cada request. Si el
 * access token había caducado, lo refresca y ROTA el refresh token. El probe
 * efímero persiste el storageState ANTES de cerrar el contexto para que el
 * fichero de sesión refleje los tokens frescos — sin esto, quedaría con un
 * refresh token que Supabase ya invalidó.
 */

const PROBE_TIMEOUT_MS = 120_000;
const RELOGIN_TIMEOUT_MS = 120_000;

async function writeEmptyState(): Promise<void> {
  await fs.mkdir(AUTH_DIR, { recursive: true });
  await fs.writeFile(
    STORAGE_STATE,
    JSON.stringify({ cookies: [], origins: [] }, null, 2),
    "utf8",
  );
}

/** Devuelve true si el fichero de sesión existe y contiene al menos una cookie sb-*. */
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
    await tutorialYaVisto(context);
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
          error: `El servidor (${BASE_URL}) no responde. Levanta 'npm run dev' (o 'npm run build && npm start') antes de correr los tests.`,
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

/**
 * El tutorial (`components/bienvenida/`) sale la primera vez que se entra y se
 * pone encima de todo. En la sesión de pruebas se da por visto ANTES de que
 * cargue la app, y viaja en el storageState con la cookie: así ninguna prueba
 * se lo encuentra tapando la pantalla. La del propio tutorial lo borra para
 * verlo.
 */
async function tutorialYaVisto(context: BrowserContext): Promise<void> {
  await context.addInitScript((clave) => {
    try {
      window.localStorage.setItem(clave, "e2e");
    } catch {
      /* sin almacenamiento: la prueba lo verá */
    }
  }, CLAVE_TUTORIAL_VISTO);
}

setup("authenticate", async ({ page }) => {
  // El probe y el re-login tienen su propio tope (120 s cada uno): que el del
  // test (60 s en la config) no los corte antes, con un servidor frío o lento.
  setup.setTimeout(PROBE_TIMEOUT_MS + RELOGIN_TIMEOUT_MS + 30_000);
  const creds = credencialesDeLaCuenta();
  console.log(`[auth.setup] Cuenta: ${CUENTA} (${NOMBRE_DEL_STORAGE}).`);

  // ── 1) Verificar la sesión pre-grabada ────────────────────────────────────
  const probe = await probeStorageState();

  if (probe.status === "alive") {
    console.log(
      "[auth.setup] ✓ Sesión pre-grabada VÁLIDA — aterriza en /calendario.\n" +
        `  Se reutiliza ${NOMBRE_DEL_STORAGE}.`,
    );
    setup.skip(true, `Sesión pre-grabada activa: se reutiliza ${NOMBRE_DEL_STORAGE}.`);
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
    setup.skip(true, `Sesión válida (cuenta no vinculada): ${NOMBRE_DEL_STORAGE} reutilizable.`);
    return;
  }

  if (probe.status === "server-unreachable") {
    throw new Error(
      `[auth.setup] ✗ IMPOSIBLE VERIFICAR LA SESIÓN — el servidor no responde.\n` +
        `  Detalle: ${probe.error}\n` +
        `  Acción: levanta 'npm run dev' y vuelve a correr los tests.\n` +
        `  NOTA: ${NOMBRE_DEL_STORAGE} NO ha sido modificado.`,
    );
  }

  // probe.status === "expired"
  console.warn(
    `[auth.setup] ⚠ La sesión pre-grabada en ${NOMBRE_DEL_STORAGE} HA CADUCADO\n` +
      "  (o no existe / está vacía). Intentando re-login…",
  );

  // ── 2) Sin credenciales y sesión expirada → aviso exacto de qué hacer ─────
  if (!creds) {
    await writeEmptyState();
    console.error(
      "\n[auth.setup] ✗ SESIÓN EXPIRADA — ACCIÓN REQUERIDA\n" +
        `  ${NOMBRE_DEL_STORAGE} ha expirado (o no existe) y no hay credenciales para regenerarla.\n` +
        `  Faltan ${VARIABLES_DE_LA_CUENTA}.\n` +
        (CUENTA === "prueba"
          ? "  En entrenos-online: npm run entrenador:prueba -- --apply (crea el atleta de prueba y deja aquí sus credenciales).\n"
          : `  O graba una sesión a mano: npx playwright codegen --save-storage=${NOMBRE_DEL_STORAGE} ${BASE_URL}/login\n`),
    );
    process.exit(1);
  }

  // ── 3) Intentar re-login con las credenciales de la cuenta ────────────────
  console.log(`[auth.setup] Intentando re-login como ${creds.email}…`);

  await tutorialYaVisto(page.context());
  await page.goto("/login");

  // Esperar a que el formulario de login esté disponible.
  // La etiqueta es «Correo» desde el 23-dic-2026 (antes «Email»).
  const emailInput = page.getByLabel(/correo|email/i);
  await emailInput.waitFor({ state: "visible", timeout: 15_000 });

  await emailInput.fill(creds.email);
  // Entera: el botón del ojo se llama «Mostrar contraseña» y también casaría.
  await page.getByLabel(/^(contrase[ñn]a|password)$/i).fill(creds.password);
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
        `    1. Verifica ${VARIABLES_DE_LA_CUENTA}.\n` +
        `    2. O graba la sesión a mano: npx playwright codegen --save-storage=${NOMBRE_DEL_STORAGE} ${BASE_URL}/login\n` +
        `  NOTA: ${NOMBRE_DEL_STORAGE} NO ha sido sobrescrito.`,
    );
  }

  // ── 4) Persistir el storageState ───────────────────────────────────────────
  await fs.mkdir(AUTH_DIR, { recursive: true });
  await page.context().storageState({ path: STORAGE_STATE });

  const finalPath = page.url();
  const isUnlinked = new URL(finalPath).pathname.startsWith("/sin-vincular");
  if (isUnlinked) {
    console.log(
      "[auth.setup] ✓ Re-login exitoso — cuenta no vinculada (/sin-vincular).\n" +
        `  ${NOMBRE_DEL_STORAGE} actualizado.`,
    );
  } else {
    console.log(`[auth.setup] ✓ Re-login exitoso. ${NOMBRE_DEL_STORAGE} actualizado.`);
  }
});

import fs from "node:fs";
import path from "node:path";

/**
 * QUÉ CUENTA usa el arnés de Playwright — el único sitio que lo decide.
 *
 *   · `prueba` (POR DEFECTO): el ATLETA DE PRUEBA (`carla.prueba@entrenos.test`,
 *     Carla, con una tendinopatía en vuelta; atleta `is_test` de la cuenta de
 *     entrenador de prueba, datos inventados). Lo crea, en entrenos-online,
 *     `npm run entrenador:prueba -- --apply`, que deja sus credenciales en el
 *     `.env.local` de ESTE repo. Su sesión se graba en
 *     `tests/.auth/atleta-prueba.json`. ES LA QUE USAN LOS AGENTES para
 *     verificar en pantalla y para ESCRIBIR como el atleta (feedback, dolor,
 *     mensajes, integraciones, ajustes…): todo lo que toca es de la cuenta de
 *     prueba.
 *   · `real` (solo con `E2E_CUENTA=real`): la sesión histórica
 *     `tests/.auth/session.json` (el atleta demo del entrenador REAL). No se usa
 *     para verificar: lo que se escribe ahí lo ve el entrenador de verdad.
 *
 * Credenciales (solo para re-loguear si la sesión grabada caducó):
 *   · prueba → `E2E_TEST_ATHLETE_EMAIL` / `E2E_TEST_ATHLETE_PASSWORD`, del
 *     entorno o de `.env.local` (de él se leen SOLO esas dos variables);
 *   · real → `ATHLETE_EMAIL` / `ATHLETE_PASSWORD` del entorno.
 *
 * Lo usan `playwright.config.ts`, `tests/auth.setup.ts` y `tests/auth.teardown.ts`.
 */

export type CuentaE2E = "prueba" | "real";

export const CUENTA: CuentaE2E = process.env["E2E_CUENTA"] === "real" ? "real" : "prueba";

export const BASE_URL = process.env["E2E_BASE_URL"] ?? "http://localhost:3000";

export const AUTH_DIR = path.resolve(process.cwd(), "tests", ".auth");

export const STORAGE_STATE = path.join(AUTH_DIR, CUENTA === "prueba" ? "atleta-prueba.json" : "session.json");

/** El nombre del fichero de sesión, para los mensajes. */
export const NOMBRE_DEL_STORAGE = path.relative(process.cwd(), STORAGE_STATE).replace(/\\/g, "/");

/** Una variable del entorno o, si no está, de `.env.local` (sin cargar nada más). */
function deEnvLocal(clave: string): string | undefined {
  if (process.env[clave]) return process.env[clave];
  try {
    const texto = fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf8");
    for (const linea of texto.split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(linea);
      if (m && m[1] === clave) return m[2]!.replace(/^(["'])(.*)\1$/, "$2");
    }
  } catch {
    /* sin .env.local */
  }
  return undefined;
}

export function credencialesDeLaCuenta(): { email: string; password: string } | null {
  const email = CUENTA === "prueba" ? deEnvLocal("E2E_TEST_ATHLETE_EMAIL") : process.env["ATHLETE_EMAIL"];
  const password = CUENTA === "prueba" ? deEnvLocal("E2E_TEST_ATHLETE_PASSWORD") : process.env["ATHLETE_PASSWORD"];
  if (!email || !password) return null;
  return { email, password };
}

/** Qué variables faltan, en palabras, para los mensajes del setup. */
export const VARIABLES_DE_LA_CUENTA =
  CUENTA === "prueba"
    ? "E2E_TEST_ATHLETE_EMAIL / E2E_TEST_ATHLETE_PASSWORD en .env.local (las escribe, en entrenos-online, `npm run entrenador:prueba -- --apply`)"
    : "ATHLETE_EMAIL / ATHLETE_PASSWORD en el entorno";

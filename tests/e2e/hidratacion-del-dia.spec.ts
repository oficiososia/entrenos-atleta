import { promises as fs } from "node:fs";

import { expect, test, type Browser, type BrowserContext } from "@playwright/test";

import { STORAGE_STATE } from "../helpers/cuenta";

/**
 * hidratacion-del-dia — el detalle de un día se hidrata sin diferencias entre
 * lo que manda el servidor y lo que pinta el navegador.
 *
 * El 25-dic-2026, con la ficha de la sesión en producción, los días de una
 * atleta real (sin plan y con actividades por su cuenta) lanzaban el error de
 * React #418 al cargar. La hora de cada actividad se formateaba en el huso de
 * quien pinta: el servidor (UTC) escribía «08:30» y el navegador
 * (Europe/Madrid) «09:30». Además de romper la hidratación, la hora que
 * quedaba en pantalla era falsa. El arreglo está en el origen
 * (`formatTimeShort`, lib/actividades/format.ts): la hora es la del reloj del
 * atleta y no depende de dónde se pinte.
 *
 * Qué vigila: en cada día, (1) React no lanza ningún error de hidratación y
 * (2) cada `<time>` del HTML del servidor dice lo mismo después de hidratar.
 * Se pasa en DOS husos de navegador muy separados (Madrid y Auckland): sea
 * cual sea el del servidor, al menos uno es distinto, así que la prueba no
 * pasa «de casualidad» porque servidor y navegador coincidan.
 *
 * Cómo se lanza, contra un build de producción con el servidor en UTC (como
 * en Vercel) y el navegador en Europe/Madrid:
 *
 *   npm run build
 *   TZ=UTC npx next start -p 3100
 *   E2E_BASE_URL=http://localhost:3100 npx playwright test tests/e2e/hidratacion-del-dia.spec.ts --project=movil --no-deps
 *
 * «Hoy» y la semana (27-dic-2026) van aparte, al final: escriben la hora de lo
 * hecho y qué semana es, y ninguna de las dos depende del huso del navegador.
 *
 * Por defecto mira los últimos 14 días de la cuenta; `E2E_DIAS` fija otros
 * (`E2E_DIAS=2026-12-17,2026-12-19`). Solo lectura: se aborta toda petición
 * que no sea GET. Si en esos días la cuenta no tiene ninguna actividad con
 * hora, el caso que importa no se ha visto: se anota y la prueba se salta.
 */

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "movil", "una pasada basta: el proyecto movil (Chromium)");
});

/** Madrid (el de casi todos los atletas) y las antípodas: uno de los dos no es el del servidor. */
const HUSOS = ["Europe/Madrid", "Pacific/Auckland"];

const ERROR_DE_HIDRATACION = /Minified React error #(418|419|421|422|423|425)\b|hydrat/i;

function diasAMirar(): string[] {
  const pedidos = (process.env["E2E_DIAS"] ?? "")
    .split(",")
    .map((d) => d.trim())
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (pedidos.length > 0) return pedidos;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  const [a, m, d] = hoy.split("-").map(Number);
  return Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(a!, m! - 1, d! - i)).toISOString().slice(0, 10));
}

async function contexto(browser: Browser, baseURL: string, huso: string): Promise<BrowserContext> {
  const host = new URL(baseURL).hostname;
  const guardado = JSON.parse(await fs.readFile(STORAGE_STATE, "utf8")) as { cookies: Array<Record<string, unknown>> };
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: "es-ES",
    timezoneId: huso,
    serviceWorkers: "block",
    storageState: {
      cookies: guardado.cookies.map((c) => ({ ...c, domain: host, secure: baseURL.startsWith("https") })),
      origins: [],
    } as never,
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("entrenos:tutorial-visto:v2", "1");
    } catch {}
  });
  await ctx.route("**/*", (r) => (["GET", "HEAD", "OPTIONS"].includes(r.request().method()) ? r.continue() : r.abort()));
  return ctx;
}

/** El texto de cada `<time>` del HTML tal como sale del servidor, antes de que React toque nada. */
function horasDelHtml(html: string): string[] {
  return [...html.matchAll(/<time\b[^>]*>([^<]*)<\/time>/g)].map((m) => m[1]!.trim());
}

for (const huso of HUSOS) {
  test(`el día se hidrata igual que lo mandó el servidor, con el navegador en ${huso}`, async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    const ctx = await contexto(browser, baseURL!, huso);
    const fallos: string[] = [];
    let diasConHora = 0;

    for (const dia of diasAMirar()) {
      const ruta = `/calendario/dia/${dia}`;
      const respuesta = await ctx.request.get(ruta);
      expect(respuesta.ok(), `${ruta} responde`).toBe(true);
      const delServidor = horasDelHtml(await respuesta.text());

      const page = await ctx.newPage();
      const errores: string[] = [];
      page.on("pageerror", (e) => errores.push(String(e.message)));
      page.on("console", (m) => {
        if (m.type() === "error") errores.push(m.text());
      });
      await page.goto(ruta, { waitUntil: "networkidle" });
      // La hidratación ya ha corrido: el titular de la ficha responde al scroll.
      await expect(page.locator("main h1").first()).toBeVisible();
      const hidratado = await page.locator("main time").allTextContents();
      await page.close();

      if (delServidor.length > 0) diasConHora++;
      const deHidratacion = errores.filter((e) => ERROR_DE_HIDRATACION.test(e));
      if (deHidratacion.length > 0) fallos.push(`${ruta}: ${deHidratacion[0]!.slice(0, 160)}`);
      const yaHidratado = hidratado.map((t) => t.trim());
      if (JSON.stringify(yaHidratado) !== JSON.stringify(delServidor)) {
        fallos.push(`${ruta}: el servidor escribió ${JSON.stringify(delServidor)} y el navegador ${JSON.stringify(yaHidratado)}`);
      }
    }
    await ctx.close();

    expect(fallos, fallos.join("\n")).toEqual([]);
    if (diasConHora === 0) {
      test.info().annotations.push({ type: "sin datos", description: "ningún día mirado tiene una actividad con hora" });
      test.skip(true, "la cuenta no tiene actividades con hora en esos días: el caso no se ha visto");
    }
  });
}

for (const huso of HUSOS) {
  test(`«Hoy» y la semana se hidratan sin diferencias, con el navegador en ${huso}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ctx = await contexto(browser, baseURL!, huso);
    const fallos: string[] = [];
    for (const ruta of ["/", "/calendario/semana?desde=hoy"]) {
      const page = await ctx.newPage();
      const errores: string[] = [];
      page.on("pageerror", (e) => errores.push(String(e.message)));
      page.on("console", (m) => {
        if (m.type() === "error") errores.push(m.text());
      });
      await page.goto(ruta, { waitUntil: "networkidle" });
      await expect(page.locator("main h1").first()).toBeVisible();
      const deHidratacion = errores.filter((e) => ERROR_DE_HIDRATACION.test(e));
      if (deHidratacion.length > 0) fallos.push(`${ruta}: ${deHidratacion[0]!.slice(0, 160)}`);
      // La semana la fija el día de Madrid, nunca el huso del navegador.
      if (ruta !== "/") {
        const deMadrid = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
        const lunes = new Date(`${deMadrid}T00:00:00Z`);
        lunes.setUTCDate(lunes.getUTCDate() - ((lunes.getUTCDay() + 6) % 7));
        await expect(page.locator('nav[aria-label="Semanas"] p')).toContainText(new RegExp(`Esta semana ${lunes.getUTCDate()}\\b`));
      }
      await page.close();
    }
    await ctx.close();
    expect(fallos, fallos.join("\n")).toEqual([]);
  });
}

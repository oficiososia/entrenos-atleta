import { promises as fs } from "node:fs";

import { expect, test, type Browser, type BrowserContext } from "@playwright/test";

import { STORAGE_STATE } from "../helpers/cuenta";

/**
 * sistema-ui-produccion — ¿llega el sistema de la UI entero al CSS servido?
 *
 * El 10-nov-2026 producción sirvió el `app/globals.css` de un commit anterior
 * (caché de build de Turbopack restaurada en Vercel) con los CSS Modules ya
 * nuevos: sin `--radio-*`, `--control-*`, `.diana` ni `.concentrica`. La tira de
 * días salía en pico y la opción elegida del selector segmentado quedaba TAPADA
 * por su pastilla (sin `.diana` el botón no es `relative` y la pastilla,
 * posicionada, pinta encima). En el dev local no pasaba. El build lo vigila ya
 * `scripts/comprobar-css-del-build.mjs`; este spec lo mira en el navegador,
 * contra lo que se le diga:
 *
 *   E2E_BASE_URL=http://localhost:3100 npx playwright test tests/e2e/sistema-ui-produccion.spec.ts --project=movil --no-deps
 *   E2E_BASE_URL=https://entrenos-atleta.vercel.app E2E_CUENTA=real npx playwright test tests/e2e/sistema-ui-produccion.spec.ts --project=movil --no-deps
 *
 * `--no-deps`: contra producción NO debe correr `auth.setup` (re-loguearía con
 * contraseña). Solo lectura: se aborta toda petición que no sea GET. La sesión
 * (la de `tests/.auth/`) se reescribe al dominio que toque y, como el servidor
 * puede rotar el token, el rotado se devuelve al fichero (en `localhost`).
 * Sin sesión válida o con consentimientos pendientes, la parte de Hoy se salta.
 */

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "movil", "una pasada basta: el proyecto movil (390, Chromium)");
});

async function contextoDeSoloLectura(browser: Browser, baseURL: string, conSesion: boolean): Promise<BrowserContext> {
  const host = new URL(baseURL).hostname;
  let storageState: { cookies: Array<Record<string, unknown>>; origins: never[] } | undefined;
  if (conSesion) {
    const guardado = JSON.parse(await fs.readFile(STORAGE_STATE, "utf8")) as { cookies: Array<Record<string, unknown>> };
    storageState = {
      cookies: guardado.cookies.map((c) => ({ ...c, domain: host, secure: baseURL.startsWith("https") })),
      origins: [],
    };
  }
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
    storageState: storageState as never,
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("entrenos:tutorial-visto:v2", "1");
    } catch {}
  });
  await ctx.route("**/*", (r) => (["GET", "HEAD", "OPTIONS"].includes(r.request().method()) ? r.continue() : r.abort()));
  return ctx;
}

async function devolverSesionRotada(ctx: BrowserContext) {
  const rotadas = (await ctx.storageState()).cookies.filter((c) => c.name.startsWith("sb-"));
  if (rotadas.length === 0) return;
  const guardado = JSON.parse(await fs.readFile(STORAGE_STATE, "utf8")) as { cookies: Array<{ name: string }> };
  guardado.cookies = [
    ...guardado.cookies.filter((c) => !c.name.startsWith("sb-")),
    ...rotadas.map((c) => ({ ...c, domain: "localhost", secure: false })),
  ];
  await fs.writeFile(STORAGE_STATE, JSON.stringify(guardado, null, 2));
}

test("el CSS servido lleva la escala de radios, las alturas y .diana (página pública)", async ({ browser, baseURL }) => {
  const ctx = await contextoDeSoloLectura(browser, baseURL!, false);
  const page = await ctx.newPage();
  await page.goto("/login");
  const css = await page.evaluate(() => {
    const raiz = getComputedStyle(document.documentElement);
    const selectores = [...document.styleSheets].flatMap((h) => {
      const salida: string[] = [];
      const recorrer = (reglas: CSSRuleList) => {
        for (const r of reglas) {
          if (r instanceof CSSStyleRule) salida.push(r.selectorText);
          if ("cssRules" in r && (r as CSSGroupingRule).cssRules) recorrer((r as CSSGroupingRule).cssRules);
        }
      };
      try {
        recorrer(h.cssRules);
      } catch {}
      return salida;
    });
    return {
      pildora: raiz.getPropertyValue("--radio-pildora").trim(),
      control: raiz.getPropertyValue("--radio-control").trim(),
      chip: raiz.getPropertyValue("--control-chip").trim(),
      diana: selectores.some((s) => /(^|,\s*)\.diana(\s*,|$)/.test(s)),
      concentrica: selectores.some((s) => /\.concentrica\b/.test(s)),
    };
  });
  expect(css).toEqual({ pildora: "999px", control: "10px", chip: "40px", diana: true, concentrica: true });
  await ctx.close();
});

test("Hoy: la tira de días en píldora y el segmentado elegido con su texto a la vista", async ({ browser, baseURL }) => {
  const ctx = await contextoDeSoloLectura(browser, baseURL!, true);
  const page = await ctx.newPage();
  try {
    await page.goto("/");
    const ruta = new URL(page.url()).pathname;
    test.skip(ruta !== "/", `la sesión de prueba no llega a Hoy (acaba en ${ruta})`);

    const dias = page.getByRole("navigation", { name: "Días de la semana" }).getByRole("link");
    await expect(dias.first()).toBeVisible();
    for (const radio of await dias.evaluateAll((as) => as.map((a) => parseFloat(getComputedStyle(a).borderTopLeftRadius)))) {
      expect(radio, "cada día de la tira es una píldora").toBeGreaterThanOrEqual(20);
    }

    const elegida = page.getByRole("tab", { selected: true }).first();
    await elegida.scrollIntoViewIfNeeded();
    const vista = await elegida.evaluate((b) => {
      // La pastilla del fondo va posicionada y es `pointer-events: none`, así
      // que `elementFromPoint` no la ve aunque tape el texto. Lo que decide
      // quién pinta encima es el orden de pintado: la pastilla va ANTES en el
      // DOM, así que el texto solo queda por encima si su botón también está
      // posicionado (`.diana` → `relative`). Sin eso, píldora negra sin texto.
      const pastilla = b.parentElement?.querySelector("span[aria-hidden]");
      const posicionPastilla = pastilla ? getComputedStyle(pastilla).position : "static";
      const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const lum = ([r0, g0, b0]: number[]) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r0) + 0.7152 * f(g0) + 0.0722 * f(b0);
      };
      const a = lum(rgb(getComputedStyle(b).color));
      const fondo = lum(rgb(pastilla ? getComputedStyle(pastilla).backgroundColor : "rgb(255,255,255)"));
      return {
        texto: b.textContent?.trim() ?? "",
        textoPorEncima: posicionPastilla === "static" || getComputedStyle(b).position !== "static",
        contraste: (Math.max(a, fondo) + 0.05) / (Math.min(a, fondo) + 0.05),
      };
    });
    expect(vista.texto).not.toBe("");
    expect(vista.textoPorEncima, "la pastilla no tapa el texto de la opción elegida").toBe(true);
    expect(vista.contraste, "texto de la opción elegida sobre su pastilla").toBeGreaterThanOrEqual(4.5);
  } finally {
    await devolverSesionRotada(ctx);
    await ctx.close();
  }
});

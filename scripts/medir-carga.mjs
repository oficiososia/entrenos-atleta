/**
 * Mide lo que tarda Nexo en enseñar CONTENIDO (no el esqueleto) en cada
 * pantalla y lo que tarda en cambiar de pestaña, como lo sufre un atleta con
 * el móvil: 390×844, perfil Android (Pixel 7), red 4G simulada y CPU ×4.
 *
 *   node scripts/medir-carga.mjs <base-url> <salida.json> [repeticiones]
 *
 *   · base-url: https://entrenos-atleta.vercel.app (producción) o el build de
 *     producción local (http://localhost:3100). Nunca el dev: no mide lo mismo.
 *   · Sesión: la del ATLETA DE PRUEBA (`tests/.auth/atleta-prueba.json`), con la
 *     cookie llevada al dominio medido. Al terminar se guarda la cookie que haya
 *     rotado el servidor (si no, la siguiente ejecución arrancaría con un
 *     refresh token ya gastado). No escribe contraseñas.
 *   · SOLO LECTURA: se aborta toda petición que no sea GET (server actions,
 *     avisos, «traer al abrir»…) y se bloquea el service worker.
 *
 * «Contenido útil»: en `#contenido` no queda ningún esqueleto visible
 * (`.esqueleto` y los huecos `panelEsperando`; no `aria-busy`, que también lo llevan los botones y el interruptor de avisos mientras comprueba), hay texto
 * (> 40 caracteres) y eso se mantiene 300 ms seguidos; el tiempo es el del
 * PRIMER fotograma de esa ventana. Cada carga en frío vacía antes la caché.
 *
 * Red: la «Slow 4G» de Lighthouse (150 ms de RTT, 1,6 Mbit/s de bajada,
 * 750 kbit/s de subida). El TTFB del servidor se mide aparte, SIN simular red,
 * para que sea el tiempo del servidor y no el de la red simulada.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, devices } from "@playwright/test";

const BASE = (process.argv[2] ?? "https://entrenos-atleta.vercel.app").replace(/\/$/, "");
const SALIDA = process.argv[3] ?? "carga.json";
const REPETICIONES = Number(process.argv[4] ?? 3);
const STORAGE = path.resolve("tests/.auth/atleta-prueba.json");

const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());

const PANTALLAS = [
  ["Hoy", "/"],
  ["Calendario", "/calendario"],
  ["Día", `/calendario/dia/${hoy}`],
  ["Analítica", "/analitica"],
  ["Actividades", "/actividades"],
  ["Grupo", "/grupo"],
  ["Chat del grupo", "/grupo/chat"],
  ["Coach", "/coach"],
  ["Ajustes", "/ajustes"],
  ["Tiempo", `/tiempo/${hoy}`],
  // Públicas (y la de consentimientos): se miden siempre.
  ["Consentimientos", "/consentimientos"],
  ["Privacidad", "/privacidad"],
  ["Términos", "/terminos"],
];

// Orden de la barra del móvil: Calendario · Grupo · Hoy · Analítica · Ajustes.
const RECORRIDO_PESTANAS = ["/calendario", "/grupo", "/", "/analitica", "/ajustes", "/calendario", "/"];

const RED_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8,
  uploadThroughput: (750 * 1024 * 0.9) / 8,
};

const SONDA = `
(() => {
  // El tutorial de la primera vez (un <dialog> modal) ya lo vio: si no, tapa la barra.
  // Igual los avisos de «Hoy» (disponibilidad, reloj): como si los hubiera cerrado ahora.
  try {
    localStorage.setItem("entrenos:tutorial-visto:v2", "1");
    localStorage.setItem("entrenos:avisos-cerrados:v1", JSON.stringify({ disponibilidad: Date.now(), reloj: Date.now() }));
  } catch {}
  if (window.__carga) return;
  const SEL = '.esqueleto, [class*="panelEsperando"]';
  const VACIO = /sin datos|no hay datos|todav[ií]a no hay|no tienes nada/i;
  const c = (window.__carga = { desde: 0, objetivo: null, listo: null, candidato: null, vacios: [], esqueletos: false });
  c.armar = (objetivo) => { c.desde = performance.now(); c.objetivo = objetivo; c.listo = null; c.candidato = null; c.vacios = []; c.esqueletos = false; };
  const mirar = () => {
    const t = performance.now();
    if (c.listo === null) {
      const main = document.getElementById('contenido');
      const ruta = location.pathname;
      const enRuta = c.objetivo === null || ruta === c.objetivo || (c.objetivo !== '/' && ruta.startsWith(c.objetivo));
      let ok = false;
      if (main && enRuta) {
        const sk = [...main.querySelectorAll(SEL)].some((e) => e.getClientRects().length > 0);
        if (sk) c.esqueletos = true;
        const texto = (main.innerText || '').trim();
        ok = !sk && texto.length > 40;
        if (VACIO.test(texto)) c.vacios.push(Math.round(t - c.desde));
      } else if (!main && /consentimientos|login|sin-vincular/.test(ruta)) {
        ok = (document.body.innerText || '').trim().length > 40;
      }
      if (ok) {
        if (c.candidato === null) c.candidato = t;
        else if (t - c.candidato >= 300) c.listo = c.candidato - c.desde;
      } else c.candidato = null;
    }
    requestAnimationFrame(mirar);
  };
  requestAnimationFrame(mirar);
})();
`;

function cookiesPara(base, state) {
  const url = new URL(base);
  return state.cookies
    .filter((c) => c.name.startsWith("sb-"))
    .map((c) => ({ ...c, domain: url.hostname, secure: url.protocol === "https:", sameSite: "Lax" }));
}

function mediana(xs) {
  const v = xs.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const m = Math.floor(v.length / 2);
  return Math.round(v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2);
}

async function esperarListo(page, timeout = 40_000) {
  try {
    await page.waitForFunction(() => window.__carga && window.__carga.listo !== null, null, { timeout, polling: 100 });
  } catch {
    return null;
  }
  return page.evaluate(() => ({ listo: window.__carga.listo, vacios: window.__carga.vacios, esqueletos: window.__carga.esqueletos }));
}

async function recursos(page) {
  return page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    const suma = (f) => res.filter(f).reduce((s, r) => s + (r.transferSize || 0), 0);
    const sumaDec = (f) => res.filter(f).reduce((s, r) => s + (r.decodedBodySize || 0), 0);
    const esJs = (r) => /\.js(\?|$)/.test(r.name);
    const esCss = (r) => /\.css(\?|$)/.test(r.name);
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    return {
      ttfb: nav ? Math.round(nav.responseStart - nav.startTime) : null,
      htmlFin: nav ? Math.round(nav.responseEnd - nav.startTime) : null,
      htmlKB: nav ? Math.round(nav.transferSize / 1024) : null,
      fcp: fcp ? Math.round(fcp.startTime) : null,
      jsKB: Math.round(suma(esJs) / 1024),
      jsKBdescomprimido: Math.round(sumaDec(esJs) / 1024),
      jsFicheros: res.filter(esJs).length,
      cssKB: Math.round(suma(esCss) / 1024),
      peticiones: res.length,
      ruta: location.pathname,
    };
  });
}

async function main() {
  const state = JSON.parse(fs.readFileSync(STORAGE, "utf8"));
  const browser = await chromium.launch({ headless: true });
  const pixel = devices["Pixel 7"];
  const context = await browser.newContext({
    ...pixel,
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
  });
  await context.addCookies(cookiesPara(BASE, state));
  await context.addInitScript(SONDA);
  const abortadas = [];
  await context.route("**/*", (route) => {
    const req = route.request();
    if (req.method() !== "GET") {
      abortadas.push(`${req.method()} ${new URL(req.url()).pathname}`);
      return route.abort();
    }
    return route.continue();
  });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  const conRed = async (on) => {
    await cdp.send("Network.emulateNetworkConditions", on ? RED_4G : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: on ? 4 : 1 });
  };

  // Calentar: una navegación que deje rotada la sesión antes de medir.
  await conRed(false);
  await page.goto(`${BASE}/ajustes`, { waitUntil: "load", timeout: 60_000 });
  const rutaTrasEntrar = new URL(page.url()).pathname;
  console.log("tras entrar:", rutaTrasEntrar);

  const guardarSesion = async () => {
    const nuevas = (await context.cookies(BASE)).filter((c) => c.name.startsWith("sb-"));
    if (nuevas.length === 0) return;
    const otras = state.cookies.filter((c) => !c.name.startsWith("sb-"));
    state.cookies = [...otras, ...nuevas.map((c) => ({ ...c, domain: "localhost", secure: false }))];
    const tmp = `${STORAGE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, STORAGE);
  };
  await guardarSesion();
  try {
  const resultado = { base: BASE, fecha: new Date().toISOString(), hoy, rutaTrasEntrar, pantallas: [], pestanas: [], abortadas };

  for (const [nombre, ruta] of process.env.SOLO_PESTANAS ? [] : PANTALLAS) {
    const frio = [];
    const servidor = [];
    for (let i = 0; i < REPETICIONES; i++) {
      // Servidor, sin red simulada.
      await conRed(false);
      await cdp.send("Network.clearBrowserCache");
      const s0 = Date.now();
      await page.goto(`${BASE}${ruta}`, { waitUntil: "load", timeout: 60_000 });
      await esperarListo(page);
      await page.waitForTimeout(800); // lo que aún esté en vuelo (Suspense, precargas)
      servidor.push({ ...(await recursos(page)), t0: s0, t1: Date.now() });
      // Atleta: 4G + CPU ×4, en frío.
      await page.goto("about:blank");
      await cdp.send("Network.clearBrowserCache");
      await conRed(true);
      const t0 = Date.now();
      await page.goto(`${BASE}${ruta}`, { waitUntil: "commit", timeout: 90_000 });
      const listo = await esperarListo(page, 60_000);
      const r = await recursos(page);
      frio.push({ ...r, listo: listo?.listo != null ? Math.round(listo.listo) : null, vacios: listo?.vacios ?? null, esqueletos: listo?.esqueletos ?? null, reloj: Date.now() - t0 });
      await conRed(false);
    }
    const fila = {
      nombre,
      ruta,
      rutaFinal: frio[0]?.ruta,
      listoMs: mediana(frio.map((f) => f.listo)),
      listoMin: Math.min(...frio.map((f) => f.listo ?? Infinity)),
      listoMax: Math.max(...frio.map((f) => f.listo ?? -1)),
      fcpMs: mediana(frio.map((f) => f.fcp)),
      ttfb4gMs: mediana(frio.map((f) => f.ttfb)),
      ttfbServidorMs: mediana(servidor.map((s) => s.ttfb)),
      htmlCompletoServidorMs: mediana(servidor.map((s) => s.htmlFin)),
      htmlKB: mediana(frio.map((f) => f.htmlKB)),
      jsKB: mediana(frio.map((f) => f.jsKB)),
      jsKBdescomprimido: mediana(frio.map((f) => f.jsKBdescomprimido)),
      jsFicheros: mediana(frio.map((f) => f.jsFicheros)),
      cssKB: mediana(frio.map((f) => f.cssKB)),
      vacioVisto: frio.some((f) => (f.vacios ?? []).length > 0),
      crudo: { frio, servidor },
    };
    console.log(JSON.stringify({ ...fila, crudo: undefined }));
    resultado.pantallas.push(fila);
    fs.writeFileSync(SALIDA, JSON.stringify(resultado, null, 2));
  }

  // Cambios de pestaña (4G + CPU ×4), con la caché que haya dejado la sesión.
  for (let vuelta = 0; vuelta < (process.env.SOLO_PANTALLAS ? 0 : Math.max(2, REPETICIONES - 1)); vuelta++) {
    await conRed(false);
    await cdp.send("Network.clearBrowserCache");
    await conRed(true);
    await page.goto(`${BASE}/`, { waitUntil: "commit", timeout: 90_000 });
    await esperarListo(page, 60_000);
    await page.waitForTimeout(2500); // lo que dé tiempo a precargar
    if ((await page.locator('nav[aria-label="Navegación principal"]').count()) === 0) {
      console.log("sin barra de pestañas en", new URL(page.url()).pathname, "— no se miden los cambios de pestaña");
      break;
    }
    let desde = "/";
    for (const destino of RECORRIDO_PESTANAS.slice(0)) {
      if (destino === desde) continue;
      const enlace = page.locator(`nav[aria-label="Navegación principal"] a[href="${destino}"]`);
      await page.evaluate((d) => window.__carga.armar(d), destino);
      const c0 = Date.now();
      await enlace.click({ timeout: 10_000 });
      const listo = await esperarListo(page, 60_000);
      const fila = { t1: Date.now(), vuelta, desde, hasta: destino, ms: listo?.listo != null ? Math.round(listo.listo) : null, esqueleto: listo?.esqueletos ?? null, vacios: listo?.vacios ?? [], t0: c0 };
      console.log(JSON.stringify(fila));
      resultado.pestanas.push(fila);
      desde = destino;
      await page.waitForTimeout(1500);
    }
  }
  await conRed(false);

  fs.writeFileSync(SALIDA, JSON.stringify(resultado, null, 2));
  console.log("guardado", SALIDA);
  } finally {
    await guardarSesion().catch((e) => console.error("sesión no guardada", e));
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

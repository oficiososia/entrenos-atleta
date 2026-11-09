/**
 * Recorrido de Nexo en varios móviles simulados (WebKit para iPhone/iPad,
 * Chromium para Android). SOLO LECTURA: navega, mide y captura; no guarda,
 * no envía, no borra. Sin IA, sin tocar la BD (más allá de lo que ya lee la app).
 *
 * Uso (dev ya levantado en :3000):
 *   node scripts/dispositivos/probar.mjs [--solo "iPhone 13"] [--salida <dir>]
 *
 * Sesión: tests/.auth/atleta-prueba.json (Carla). Supabase rota el refresh
 * token; igual que tests/auth.teardown.ts, al acabar cada dispositivo se
 * reescribe (atómico) el storageState con las cookies vigentes.
 *
 * Escribe un JSON por dispositivo y las capturas en <salida>.
 */
import { chromium, webkit, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const args = process.argv.slice(2);
const arg = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const NUCLEO = args.includes("--nucleo");
const SOLO = arg("--solo", null);
const OUT = path.resolve(arg("--salida", "scripts/dispositivos/salida"));
const ESTADO = path.resolve(process.env.E2E_ESTADO ?? "tests/.auth/atleta-prueba.json");
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ── Dispositivos ────────────────────────────────────────────────────────────
const D = (n) => devices[n];
const DISPOSITIVOS = [
  { nombre: "iPhone SE", d: D("iPhone SE"), motor: "webkit" },
  { nombre: "iPhone 13", d: D("iPhone 13"), motor: "webkit", teclado: true, standalone: true, oscuro: true, instalarIos: true },
  { nombre: "iPhone 15 Pro Max", d: D("iPhone 15 Pro Max"), motor: "webkit", instalarIos: true },
  { nombre: "iPhone 15 Pro horizontal", d: D("iPhone 15 Pro landscape"), motor: "webkit" },
  { nombre: "Galaxy S9+", d: D("Galaxy S9+"), motor: "chromium" },
  { nombre: "Galaxy S24", d: D("Galaxy S24"), motor: "chromium" },
  { nombre: "Pixel 7", d: D("Pixel 7"), motor: "chromium", teclado: true, standalone: true, oscuro: true },
  { nombre: "iPad Mini", d: D("iPad Mini"), motor: "webkit" },
  { nombre: "iPad Pro 11", d: D("iPad Pro 11"), motor: "webkit" },
  {
    nombre: "320x568 chromium",
    d: { ...D("Pixel 7"), viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 }, deviceScaleFactor: 2 },
    motor: "chromium",
    teclado: true,
  },
  {
    nombre: "320x568 webkit",
    d: { ...D("iPhone 13"), viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 }, deviceScaleFactor: 2 },
    motor: "webkit",
    teclado: true,
  },
  // Comparación de motores con el MISMO viewport/UA: iPhone 13 en Chromium.
  { nombre: "iPhone 13 en chromium", d: D("iPhone 13"), motor: "chromium", sinTouchUa: false },
].filter((x) => !SOLO || x.nombre === SOLO);

// ── Pantallas ───────────────────────────────────────────────────────────────
let ACTIVIDAD = null;
const PANTALLAS_SESION = () => [
  ["hoy", "/"],
  ["calendario", "/calendario"],
  ["dia-0311", "/calendario/dia/2026-11-03"],
  ["dia-hoy", "/calendario/dia/2026-11-09"],
  ["analitica", "/analitica"],
  ["grupo", "/grupo"],
  ["coach", "/coach"],
  ["ajustes", "/ajustes"],
  ["ajustes-disponibilidad", "/ajustes/disponibilidad"],
  ["ajustes-tiempo", "/ajustes/tiempo"],
  ["ajustes-borrar-cuenta", "/ajustes/borrar-cuenta"],
  ["actividades", "/actividades"],
  ...(ACTIVIDAD ? [["actividad", ACTIVIDAD]] : []),
  ["zonas", "/zonas"],
  ["objetivos", "/objetivos"],
  ["integraciones", "/integraciones"],
  ["donde-entrenar", "/donde-entrenar"],
  ["tiempo-hoy", "/tiempo/2026-11-09"],
];
const PANTALLAS_SIN_SESION = [
  ["login", "/login"],
  ["recuperar", "/recuperar"],
  ["alta", "/alta"],
  ["privacidad", "/privacidad"],
  ["terminos", "/terminos"],
  ["raiz-sin-sesion", "/"],
];

// ── Sonda dentro de la página ───────────────────────────────────────────────
const SONDA = () => {
  const vw = innerWidth;
  const vh = innerHeight;
  const de = document.documentElement;
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    const c = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
    if (c) s += "." + c.slice(0, 40);
    const t = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 24);
    return s + (t ? ` «${t}»` : "");
  };
  const enPortal = (el) => !!el.closest("nextjs-portal");
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
  };
  const out = {};
  out.vw = vw;
  out.vh = vh;
  out.dpr = devicePixelRatio;
  out.hOverflow = de.scrollWidth > de.clientWidth + 1 || document.body.scrollWidth > de.clientWidth + 1;
  out.scrollW = Math.max(de.scrollWidth, document.body.scrollWidth);
  out.docH = de.scrollHeight;
  out.offenders = [];
  if (out.hOverflow) {
    for (const el of document.querySelectorAll("body *")) {
      if (enPortal(el) || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1) {
        let p = el.parentElement;
        let clip = false;
        while (p && p !== document.body) {
          if (getComputedStyle(p).overflowX !== "visible") { clip = true; break; }
          p = p.parentElement;
        }
        if (!clip) out.offenders.push(`${sel(el)} right=${Math.round(r.right)}`);
      }
      if (out.offenders.length >= 6) break;
    }
  }
  // Campos < 16 px (zoom automático de iOS al enfocar)
  out.inputsPequenos = [];
  for (const el of document.querySelectorAll("input, textarea, select")) {
    if (enPortal(el) || !visible(el)) continue;
    const t = (el.getAttribute("type") || "").toLowerCase();
    if (["hidden", "checkbox", "radio", "range", "submit", "button", "file"].includes(t)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 16) out.inputsPequenos.push(`${sel(el)} ${fs}px`);
  }
  // Objetivos táctiles
  const peq = [];
  let total = 0;
  for (const el of document.querySelectorAll("a[href], button, [role=button], [role=tab], [role=switch], input:not([type=hidden]), select, summary")) {
    if (enPortal(el) || !visible(el)) continue;
    const cs = getComputedStyle(el);
    if (el.tagName === "A" && cs.display === "inline" && el.closest("p, li, span, small")) continue; // enlace dentro de texto
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > document.documentElement.scrollHeight) continue;
    if (r.width <= 2 && r.height <= 2) continue; // radios/checks visualmente ocultos (la etiqueta es el objetivo)
    total++;
    if (r.width < 44 || r.height < 44) peq.push({ s: sel(el), w: Math.round(r.width), h: Math.round(r.height) });
  }
  out.tactilesTotal = total;
  out.tactilesPequenos = peq.length;
  out.tactilesPeor = peq.sort((a, b) => a.w * a.h - b.w * b.h).slice(0, 5).map((x) => `${x.s} ${x.w}x${x.h}`);
  out.tactiles32 = peq.filter((x) => x.w < 32 || x.h < 32).length;
  // fixed / sticky
  out.fijos = [];
  for (const el of document.querySelectorAll("body *")) {
    if (enPortal(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.position === "fixed" || cs.position === "sticky") {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      out.fijos.push(`${cs.position} ${sel(el)} top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} h=${Math.round(r.height)}`);
    }
  }
  out.fijos = out.fijos.slice(0, 8);
  // backdrop-filter
  let bf = 0;
  const bfEj = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    const v = cs.backdropFilter || cs.webkitBackdropFilter;
    if (v && v !== "none") { bf++; if (bfEj.length < 3) bfEj.push(sel(el)); }
  }
  out.backdropEnUso = bf;
  out.backdropEjemplos = bfEj;
  // Barra inferior frente al final del contenido
  const y0 = scrollY;
  scrollTo(0, 1e7);
  out.scrollFinalY = Math.round(scrollY);
  let barra = null;
  for (const el of document.querySelectorAll("body *")) {
    if (enPortal(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom >= vh - 2 && r.width >= vw * 0.6 && r.height <= 200 && r.top > vh * 0.5) { barra = { el, r }; break; }
  }
  if (barra) {
    out.barraInferior = { top: Math.round(barra.r.top), h: Math.round(barra.r.height), bottomGap: Math.round(vh - barra.r.bottom) };
    let maxB = 0;
    let quien = "";
    for (const el of document.querySelectorAll("main *, body > * *")) {
      if (enPortal(el) || !visible(el) || barra.el.contains(el) || el.contains(barra.el)) continue;
      const cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.position === "sticky") continue;
      if (el.children.length > 0) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > maxB && r.top < vh) { maxB = r.bottom; quien = sel(el); }
    }
    out.finalContenidoBottom = Math.round(maxB);
    out.contenidoTapadoPx = Math.max(0, Math.round(maxB - barra.r.top));
    out.contenidoFinalEs = quien;
  }
  scrollTo(0, y0);
  // Cabecera pegada
  out.stickyArriba = [];
  scrollTo(0, Math.min(400, de.scrollHeight));
  for (const el of document.querySelectorAll("body *")) {
    if (enPortal(el)) continue;
    const cs = getComputedStyle(el);
    if ((cs.position === "sticky" || cs.position === "fixed") && visible(el)) {
      const r = el.getBoundingClientRect();
      if (r.top <= 1 && r.top >= -1 && r.height < vh * 0.4) out.stickyArriba.push(`${sel(el)} h=${Math.round(r.height)}`);
    }
  }
  out.stickyArriba = out.stickyArriba.slice(0, 3);
  scrollTo(0, y0);
  // Fuentes
  const f = [...document.fonts].map((x) => `${x.family}:${x.status}`);
  out.fuentes = [...new Set(f)];
  out.fuentesError = f.filter((x) => x.endsWith(":error")).length;
  out.bodyFont = getComputedStyle(document.body).fontFamily.slice(0, 80);
  // Color scheme
  out.colorScheme = getComputedStyle(de).colorScheme;
  out.metaColorScheme = document.querySelector('meta[name="color-scheme"]')?.content ?? null;
  out.prefiereOscuro = matchMedia("(prefers-color-scheme: dark)").matches;
  out.fondoBody = getComputedStyle(document.body).backgroundColor;
  out.titulo = document.title;
  out.texto = (document.body.innerText || "").slice(0, 200).replace(/\s+/g, " ");
  return out;
};

const SONDA_CABECERA = async () => {
  const q = (s) => [...document.querySelectorAll(s)];
  const o = {};
  o.viewportMeta = document.querySelector('meta[name="viewport"]')?.content ?? null;
  o.themeColor = q('meta[name="theme-color"]').map((m) => `${m.content}${m.media ? " @" + m.media : ""}`);
  o.appleTouchIcon = q('link[rel="apple-touch-icon"]').map((l) => `${l.getAttribute("href")} ${l.sizes?.value ?? ""}`);
  o.appleCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content ?? null;
  o.mobileWebAppCapable = document.querySelector('meta[name="mobile-web-app-capable"]')?.content ?? null;
  o.appleStatusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.content ?? null;
  o.appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content ?? null;
  o.startupImages = q('link[rel="apple-touch-startup-image"]').length;
  o.manifestHref = document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? null;
  o.iconos = q('link[rel~="icon"]').map((l) => `${l.getAttribute("href")} ${l.sizes?.value ?? ""}`);
  o.formatDetection = document.querySelector('meta[name="format-detection"]')?.content ?? null;
  o.lang = document.documentElement.lang;
  // manifiesto + iconos
  try {
    const m = await (await fetch(o.manifestHref)).json();
    o.manifest = { display: m.display, orientation: m.orientation, start_url: m.start_url, scope: m.scope, id: m.id, theme_color: m.theme_color, background_color: m.background_color, iconos: m.icons?.length };
    o.manifestIconos = [];
    for (const ic of m.icons ?? []) {
      const r = await fetch(ic.src, { method: "GET" });
      o.manifestIconos.push(`${ic.src} ${ic.sizes} ${ic.purpose} -> ${r.status} ${r.headers.get("content-type")}`);
    }
  } catch (e) { o.manifestError = String(e); }
  o.appleTouchStatus = [];
  for (const a of [...o.appleTouchIcon.map((x) => x.split(" ")[0]), "/apple-touch-icon.png"]) {
    try { const r = await fetch(a); o.appleTouchStatus.push(`${a} -> ${r.status} ${r.headers.get("content-type")}`); } catch (e) { o.appleTouchStatus.push(`${a} -> error`); }
  }
  // Service worker
  o.sw = { api: "serviceWorker" in navigator };
  try {
    const r = await fetch("/sw.js");
    o.sw.swJs = `${r.status} ${r.headers.get("content-type")}`;
  } catch (e) { o.sw.swJs = "error"; }
  if ("serviceWorker" in navigator) {
    try {
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 6000))]);
      o.sw.ready = !!reg;
      o.sw.scope = reg?.scope ?? null;
      o.sw.activo = reg?.active?.state ?? null;
      o.sw.controlador = !!navigator.serviceWorker.controller;
    } catch (e) { o.sw.error = String(e); }
  }
  // Push / notificaciones / instalación
  o.push = {
    secureContext: isSecureContext,
    Notification: typeof Notification !== "undefined" ? Notification.permission : "NO EXISTE",
    PushManager: "PushManager" in window,
    pushEnSW: "serviceWorker" in navigator && typeof ServiceWorkerRegistration !== "undefined" && "pushManager" in ServiceWorkerRegistration.prototype,
    navigatorStandalone: navigator.standalone ?? "no definido",
    displayStandalone: matchMedia("(display-mode: standalone)").matches,
    beforeinstallprompt: "onbeforeinstallprompt" in window,
    maxTouchPoints: navigator.maxTouchPoints,
    ua: navigator.userAgent,
  };
  // Soporte CSS
  o.css = {
    dvh: CSS.supports("height", "100dvh"),
    svh: CSS.supports("height", "100svh"),
    lvh: CSS.supports("height", "100lvh"),
    backdrop: CSS.supports("backdrop-filter", "blur(4px)"),
    backdropWebkit: CSS.supports("-webkit-backdrop-filter", "blur(4px)"),
    colorMix: CSS.supports("color", "color-mix(in srgb, red, blue)"),
    containerQ: CSS.supports("container-type", "inline-size"),
    has: CSS.supports("selector(:has(a))"),
    envSafe: CSS.supports("padding-top", "env(safe-area-inset-top)"),
    viewTransition: typeof document.startViewTransition === "function",
    overscroll: CSS.supports("overscroll-behavior", "none"),
    oklch: CSS.supports("color", "oklch(0.5 0.1 200)"),
    textWrapBalance: CSS.supports("text-wrap", "balance"),
    inputFont16: null,
  };
  o.safeAreaCalculada = (() => {
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)";
    document.body.appendChild(d);
    const cs = getComputedStyle(d);
    const r = [cs.paddingTop, cs.paddingBottom, cs.paddingLeft, cs.paddingRight].join("/");
    d.remove();
    return r;
  })();
  return o;
};

// ── Utilidades ──────────────────────────────────────────────────────────────
function guardarEstado(estado) {
  if (process.env.E2E_ESTADO) return; // copia de trabajo: no se reescribe nada (el token dura 1 h)
  try {
    if (!estado.cookies?.some((c) => c.name.startsWith("sb-"))) return;
    const tmp = ESTADO + `.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(estado, null, 2));
    fs.renameSync(tmp, ESTADO);
  } catch (e) { console.warn("no se pudo persistir el estado", e.message); }
}

async function preparar(page, info) {
  page.on("pageerror", (e) => info.pageerrors.push(String(e.message ?? e).slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") info.consoleErrors.push(m.text().slice(0, 220));
  });
  page.on("response", (r) => {
    const s = r.status();
    if (s >= 400 && !/favicon|_next\/webpack-hmr/.test(r.url())) info.http.push(`${s} ${r.request().method()} ${r.url().replace(BASE, "").slice(0, 120)}`);
  });
}

async function visitar(ctx, dev, nombre, url, opciones = {}) {
  const page = await ctx.newPage();
  const info = { pageerrors: [], consoleErrors: [], http: [] };
  await preparar(page, info);
  const fila = { pantalla: nombre, url };
  const t0 = Date.now();
  try {
    const resp = await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 60000 });
    fila.status = resp?.status();
    await page.waitForLoadState("load", { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(opciones.espera ?? (NUCLEO ? 1000 : 1800));
    await page.addStyleTag({ content: "nextjs-portal,[data-nextjs-toast],[data-nextjs-dev-tools-button]{display:none!important}" }).catch(() => {});
    fila.urlFinal = page.url().replace(BASE, "");
    fila.sonda = await page.evaluate(SONDA);
    if (opciones.cabecera) fila.cabecera = await page.evaluate(SONDA_CABECERA);
    const f = path.join(OUT, "shots", `disp-${slug(dev)}${opciones.sufijo ?? ""}-${nombre}.png`);
    await page.screenshot({ path: f });
    fila.captura = path.basename(f);
    if (opciones.despues) fila.extra = await opciones.despues(page, dev, nombre);
  } catch (e) {
    fila.error = String(e.message ?? e).slice(0, 300);
  }
  fila.ms = Date.now() - t0;
  Object.assign(fila, info);
  fila.consoleErrors = [...new Set(info.consoleErrors)];
  fila.http = [...new Set(info.http)];
  await page.close().catch(() => {});
  return fila;
}

// Botón «Descargar app»: abre su hoja (solo UI) y captura.
async function probarInstalar(page, dev) {
  const btn = page.getByRole("button", { name: /Descargar app/i }).first();
  const r = { botonVisible: false };
  if ((await btn.count()) === 0) return r;
  r.botonVisible = await btn.isVisible().catch(() => false);
  if (!r.botonVisible) return r;
  await btn.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(900);
  const dlg = page.locator('[role="dialog"]').first();
  r.hojaTexto = ((await dlg.innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 420);
  await page.screenshot({ path: path.join(OUT, "shots", `disp-${slug(dev)}-instalar-hoja.png`) });
  await page.keyboard.press("Escape").catch(() => {});
  return r;
}

async function probarAjustesAvisos(page) {
  const txt = await page.evaluate(() => document.body.innerText);
  return txt.split("\n").filter((l) => /notific|aviso|push|instal|pantalla de inicio/i.test(l)).slice(0, 12);
}

async function probarTeclado(ctx, dev, rutas) {
  // Simula el teclado reduciendo el alto del viewport; comprueba que el campo enfocado queda visible y no tapado por la barra.
  const res = [];
  for (const [nombre, url, selector] of rutas) {
    const page = await ctx.newPage();
    const fila = { pantalla: nombre };
    try {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForLoadState("load").catch(() => {});
      await page.waitForTimeout(1500);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      const campo = page.locator(selector).first();
      if ((await campo.count()) === 0) { fila.nota = "sin campo"; res.push(fila); await page.close(); continue; }
      const vp = page.viewportSize();
      const alto = Math.round(vp.height * 0.52);
      await campo.focus().catch(() => {});
      await page.setViewportSize({ width: vp.width, height: alto });
      await page.waitForTimeout(600);
      await campo.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(300);
      fila.altoSimulado = alto;
      fila.medida = await page.evaluate((s) => {
        const el = document.querySelector(s);
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const top = document.elementFromPoint(cx, Math.min(Math.max(cy, 1), innerHeight - 1));
        const dentro = r.top >= 0 && r.bottom <= innerHeight;
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, dentro, tapadoPor: top && top !== el && !el.contains(top) && !top.contains(el) ? (top.tagName + "." + String(top.className).slice(0, 40)) : null, fontPx: parseFloat(getComputedStyle(el).fontSize) };
      }, selector);
      await page.screenshot({ path: path.join(OUT, "shots", `disp-${slug(dev)}-teclado-${nombre}.png`) });
    } catch (e) { fila.error = String(e.message ?? e).slice(0, 200); }
    res.push(fila);
    await page.close().catch(() => {});
  }
  return res;
}

const INIT_STANDALONE = () => {
  try { Object.defineProperty(navigator, "standalone", { get: () => true }); } catch {}
  const orig = window.matchMedia.bind(window);
  window.matchMedia = (q) => {
    if (/display-mode:\s*standalone/.test(q)) {
      const m = orig("all");
      return new Proxy(m, { get: (t, p) => (p === "matches" ? true : p === "media" ? q : typeof t[p] === "function" ? t[p].bind(t) : t[p]) });
    }
    return orig(q);
  };
};

// ── Principal ───────────────────────────────────────────────────────────────
const lanzadores = { webkit, chromium };
const navegadores = {};
async function nav(motor) {
  navegadores[motor] ??= await lanzadores[motor].launch({ headless: true });
  return navegadores[motor];
}

// Descubre una actividad para la ruta /actividades/[id]
{
  const b = await nav("chromium");
  const ctx = await b.newContext({ storageState: ESTADO, ...D("Pixel 7") });
  const p = await ctx.newPage();
  await p.goto(BASE + "/actividades", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  if (/\/login/.test(p.url())) {
    console.error("SESION CADUCADA: redirige a /login. Abortando.");
    process.exit(2);
  }
  ACTIVIDAD = await p.$$eval('a[href^="/actividades/"]', (as) => as.map((a) => a.getAttribute("href")).find((h) => /^\/actividades\/[^/]+$/.test(h)) ?? null);
  guardarEstado(await ctx.storageState());
  await ctx.close();
  console.log("actividad:", ACTIVIDAD);
}

for (const dev of DISPOSITIVOS) {
  const t0 = Date.now();
  const b = await nav(dev.motor);
  const opts = { ...dev.d };
  delete opts.defaultBrowserType;
  const resultado = { dispositivo: dev.nombre, motor: dev.motor, viewport: opts.viewport, dpr: opts.deviceScaleFactor, ua: opts.userAgent, isMobile: opts.isMobile, filas: [] };
  const opcionesSimulacion = { ...opts, deviceScaleFactor: 1 }; // capturas a escala 1 (peso)
  // 1) con sesión
  let ctx = await b.newContext({ storageState: ESTADO, ...opcionesSimulacion });
  let primera = true;
  const NUCLEO_SET = new Set(["hoy", "calendario", "dia-0311", "analitica", "grupo", "coach", "ajustes", "ajustes-disponibilidad", "actividad", "login", "alta", "privacidad"]);
  for (const [n, u] of PANTALLAS_SESION().filter(([n]) => !NUCLEO || NUCLEO_SET.has(n))) {
    const fila = await visitar(ctx, dev.nombre, n, u, {
      cabecera: primera,
      despues: async (page) => {
        const x = {};
        if (n === "hoy" && dev.instalarIos) x.instalar = await probarInstalar(page, dev.nombre);
        if (n === "hoy" && !dev.instalarIos && dev.motor === "chromium") x.instalar = await probarInstalar(page, dev.nombre);
        if (n === "ajustes") { x.avisos = await probarAjustesAvisos(page); if (dev.instalarIos) x.instalarAjustes = await probarInstalar(page, dev.nombre + " ajustes"); }
        return x;
      },
    });
    primera = false;
    resultado.filas.push(fila);
    process.stdout.write(".");
  }
  // 2) teclado simulado
  if (dev.teclado) {
    resultado.teclado = await probarTeclado(ctx, dev.nombre, [
      ["coach-chat", "/coach", "textarea, input[type=text], input:not([type])"],
      ["dia-nota", "/calendario/dia/2026-11-03", "textarea"],
      ["login-correo", "/login", "input[type=email], input[name=email]"],
    ]);
  }
  guardarEstado(await ctx.storageState());
  await ctx.close();
  // 3) modo oscuro
  if (dev.oscuro) {
    ctx = await b.newContext({ storageState: ESTADO, ...opcionesSimulacion, colorScheme: "dark" });
    resultado.oscuro = [];
    for (const [n, u] of [["hoy", "/"], ["calendario", "/calendario"], ["ajustes", "/ajustes"], ["grupo", "/grupo"]]) {
      resultado.oscuro.push(await visitar(ctx, dev.nombre, n, u, { sufijo: "-oscuro" }));
    }
    guardarEstado(await ctx.storageState());
    await ctx.close();
  }
  // 4) «instalada» simulada
  if (dev.standalone) {
    ctx = await b.newContext({ storageState: ESTADO, ...opcionesSimulacion });
    await ctx.addInitScript(INIT_STANDALONE);
    resultado.standalone = [];
    for (const [n, u] of [["hoy", "/"], ["ajustes", "/ajustes"], ["coach", "/coach"]]) {
      resultado.standalone.push(
        await visitar(ctx, dev.nombre, n, u, {
          sufijo: "-instalada",
          despues: async (page) => ({ avisos: n === "ajustes" ? await probarAjustesAvisos(page) : undefined, descargarVisible: await page.getByRole("button", { name: /Descargar app/i }).count(), standalone: await page.evaluate(() => navigator.standalone) }),
        }),
      );
    }
    guardarEstado(await ctx.storageState());
    await ctx.close();
  }
  // 5) sin sesión
  ctx = await b.newContext({ ...opcionesSimulacion });
  resultado.sinSesion = [];
  for (const [n, u] of PANTALLAS_SIN_SESION.filter(([n]) => !NUCLEO || NUCLEO_SET.has(n))) resultado.sinSesion.push(await visitar(ctx, dev.nombre, n, u, { cabecera: n === "login" }));
  await ctx.close();

  resultado.segundos = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(path.join(OUT, `${slug(dev.nombre)}.json`), JSON.stringify(resultado, null, 2));
  console.log(`\n${dev.nombre}: ${resultado.segundos}s`);
}
for (const b of Object.values(navegadores)) await b.close();
console.log("FIN");

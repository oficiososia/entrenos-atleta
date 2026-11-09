/**
 * ¿Es REGISTRABLE /sw.js en cada motor? En `next dev` la app no lo registra a
 * propósito (lib/push/browser.ts: solo en producción), así que aquí se registra
 * a mano en un contexto efímero y se mira si llega a `activated`. Sin sesión:
 * /sw.js y /offline.html son públicos. Solo lectura.
 */
import { chromium, webkit, devices } from "playwright";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const casos = [
  ["iPhone 13 webkit", webkit, devices["iPhone 13"]],
  ["iPad Pro 11 webkit", webkit, devices["iPad Pro 11"]],
  ["Pixel 7 chromium", chromium, devices["Pixel 7"]],
];
for (const [nombre, motor, d] of casos) {
  const b = await motor.launch({ headless: true });
  const ctx = await b.newContext({ ...d });
  const p = await ctx.newPage();
  await p.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
  const r = await p.evaluate(async () => {
    const o = {};
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      o.registrado = true;
      await Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(res, 8000))]);
      o.estado = (reg.active ?? reg.installing ?? reg.waiting)?.state ?? "sin worker";
      o.scope = reg.scope;
      o.pushManager = !!reg.pushManager;
      o.showNotification = typeof reg.showNotification === "function";
      o.notification = typeof Notification === "undefined" ? "NO EXISTE" : Notification.permission;
      o.cacheStorage = typeof caches !== "undefined";
      try {
        o.pushSubscribeSinPermiso = reg.pushManager ? await reg.pushManager.permissionState({ userVisibleOnly: true }) : "n/d";
      } catch (e) { o.pushSubscribeSinPermiso = "error " + e.message; }
    } catch (e) { o.registrado = false; o.error = String(e).slice(0, 160); }
    return o;
  });
  const off = await p.evaluate(async () => { const x = await fetch("/offline.html"); return x.status; }).catch(() => "error");
  console.log(nombre, JSON.stringify({ ...r, offlineHtml: off }));
  await b.close();
}

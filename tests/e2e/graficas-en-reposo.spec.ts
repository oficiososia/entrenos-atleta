import { promises as fs } from "node:fs";

import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { STORAGE_STATE } from "../helpers/cuenta";

/**
 * graficas-en-reposo — ninguna gráfica puede quedarse vacía sin que nadie la toque.
 *
 * El 23-dic-2026, con la Analítica nueva en producción, las curvas de potencia
 * y la tarjeta de forma salían sin líneas: ejes, leyenda y cifras sí, los
 * trazos no, y aparecían al hacer scroll. La línea NACÍA OCULTA (un
 * `clip-path` cerrado y una opacidad 0, puestos por una animación CSS que
 * rellenaba hacia atrás) y solo se veía si el reloj de las animaciones
 * avanzaba. En un navegador que no está pintando cuadros (una pestaña tapada,
 * un panel de previsualización) ese reloj no se mueve: la página dice
 * `visibilityState: "visible"`, `document.timeline.currentTime` vale 0 a los
 * siete segundos de cargar y la gráfica se queda en su primer fotograma.
 *
 * La regla que vigila este spec: EL DATO SE DIBUJA POR DEFECTO. La entrada
 * animada es un añadido; si la animación, el reloj o JavaScript no corren, la
 * gráfica está entera igualmente.
 *
 * Cómo lo mira: cada trazo de datos lleva `data-trazo` (`linea`, `rayas`,
 * `area`, `barra`, `punto`, y desde que la regla llegó a Grupo y Calendario,
 * `anillo` y `check`). El spec carga la pantalla SIN scroll y SIN ningún
 * evento de puntero, hace una captura y cuenta, dentro de la caja de cada
 * trazo, los píxeles de su color: es lo que hay en pantalla, sea cual sea la
 * técnica con la que alguien la oculte mañana. Dos lecturas por pantalla:
 * antes de 1 s (toda línea tiene ya trazo) y en reposo (está entera).
 *
 * Cinco condiciones: normal, con `prefers-reduced-motion`, con las animaciones
 * CSS en pausa desde antes de cargar, con la captura de Playwright en
 * `animations: "disabled"` y con el reloj de las animaciones parado (lo que le
 * pasa a una página que no pinta). Y una más para la entrada animada de
 * verdad: llegando a Potencia con un toque desde la portada.
 *
 * El viewport es de 375 de ancho y muy alto, para que quepa cada pantalla
 * entera: un trazo fuera de la vista no se puede contar en una captura.
 *
 *   E2E_BASE_URL=http://localhost:3100 npx playwright test tests/e2e/graficas-en-reposo.spec.ts --project=movil --no-deps
 *
 * Y LO QUE NO ES GRÁFICA (25-dic-2026): la misma regla vale para el contenido
 * de una pantalla. «Avisos» marca con `data-contenido` sus filas (`fila`), el
 * punto de lo no leído (`punto`) y su estado vacío (`vacio`), y la segunda
 * tanda de tests mira, en las mismas seis condiciones, que estén pintados: la
 * tinta de su texto (o el color del punto) contada en la captura. Si la cuenta
 * no tiene avisos, lo que tiene que verse es el vacío.
 *
 * Mejor contra un build de producción (`next build` + `next start`). Solo
 * lectura: se aborta toda petición que no sea GET. Una pantalla donde la
 * cuenta no tiene datos (sin trazos) se anota y se salta.
 *
 * LA CAPA COMÚN (26-dic-2026). La misma regla, en lo que comparten todas las
 * pantallas; un caso por pieza al final del archivo, todos con el reloj de
 * las animaciones parado:
 *  · la entrada escalonada de los bloques de una pantalla: se ven igual que
 *    en reposo; y sin JavaScript, el HTML del servidor no trae nada de la
 *    entrada que los esconda;
 *  · las hojas: abierta, la hoja está en su sitio y su fondo, oscurecido;
 *  · `.aparecer`: lo que lleva la clase está a la vista;
 *  · las gráficas de `entra-en-pantalla`: ninguna espera escondida, tampoco
 *    las que quedan por debajo de la pantalla.
 * Aquí no se cuentan píxeles: se mira la opacidad con que se ve cada pieza (la
 * suya por la de todo lo que tiene encima) y dónde está su caja. Y, con el
 * reloj en marcha, que la entrada sigue viva: se pone y se quita sola.
 */

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "movil", "una pasada basta: el proyecto movil (Chromium)");
});

// La semana del Calendario (su barra de volumen y el check de cada día hecho) solo sale con `vista=semana`.
const PANTALLAS = ["/", "/calendario", "/calendario?vista=semana", "/calendario/semana", "/grupo", "/analitica", "/analitica/volumen", "/analitica/zonas", "/analitica/potencia", "/analitica/carrera"];

/**
 * Las pantallas cuya dirección depende de la cuenta: la ficha de una actividad
 * (sus gráficas enlazadas y sus barras de zona) y la sesión sin hacer. A cada
 * una se llega leyendo el primer enlace que la abre en su lista; si la cuenta
 * no tiene ninguno, se anota y se salta. No se toca nada: solo se lee el `href`.
 *
 * El Calendario abre en hoy, y la de hoy nunca es una sesión sin hacer: antes
 * hay que abrir un día que la tenga (`casilla`, del mes en curso o del anterior).
 */
const PANTALLAS_POR_ENLACE: Array<{ que: string; desde: string; enlace: string; casilla?: string }> = [
  { que: "la ficha de una actividad", desde: "/actividades", enlace: 'a[href^="/actividades/"]:not([href^="/actividades/sin-hacer/"])' },
  { que: "la sesión sin hacer", desde: "/calendario", enlace: 'a[href^="/actividades/sin-hacer/"]', casilla: '[data-f][aria-label*="no realizada"]' },
];

/** Para mirar solo unas pantallas: `E2E_PANTALLAS=/actividades,/calendario` (por dónde empieza su dirección). */
const SOLO = (process.env["E2E_PANTALLAS"] ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const entra = (ruta: string) => SOLO.length === 0 || SOLO.some((s) => ruta === s || ruta.startsWith(`${s}/`) || ruta.startsWith(`${s}?`));

type Condicion = "normal" | "movimiento reducido" | "animaciones CSS en pausa" | "captura sin animaciones" | "pausa y captura sin animaciones" | "reloj parado";

/** Lo mínimo para decir que una línea «tiene trazo»: motas de suavizado de otra cosa no cuentan. */
const TRAZO_MINIMO_PX = 10;
/** Cuánto esperar a que la pantalla esté en reposo antes de la segunda lectura. */
const REPOSO_MS = 2600;

type Trazo = {
  n: number;
  tipo: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacidad: number;
  enPantalla: boolean;
  /** Solo en `anillo`: los píxeles que ocupa el arco que dicen sus atributos (largo × grosor). */
  esperado: number;
  /** Cuánto de su caja de maqueta ocupa en pantalla: una barra aplastada por un `scale` da casi 0. */
  ocupa: number;
};

type Lectura = Trazo & { columnas: number; pixeles: number };

/** Lo que le pasa a una página que no pinta: el reloj de las animaciones no avanza. */
async function pararElReloj(ctx: BrowserContext, page: Page) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
}

async function contexto(
  browser: Browser,
  baseURL: string,
  condicion: Condicion,
  { sinJavaScript = false, alto = 2600 }: { sinJavaScript?: boolean; alto?: number } = {},
): Promise<BrowserContext> {
  const host = new URL(baseURL).hostname;
  const guardado = JSON.parse(await fs.readFile(STORAGE_STATE, "utf8")) as { cookies: Array<Record<string, unknown>> };
  const ctx = await browser.newContext({
    baseURL,
    javaScriptEnabled: !sinJavaScript,
    viewport: { width: 375, height: alto },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
    reducedMotion: condicion === "movimiento reducido" ? "reduce" : "no-preference",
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
  if (condicion === "animaciones CSS en pausa" || condicion === "pausa y captura sin animaciones") {
    // Antes de que exista el documento: una hoja adoptada no depende del DOM ni de la CSP.
    await ctx.addInitScript(() => {
      const hoja = new CSSStyleSheet();
      hoja.replaceSync("*, *::before, *::after { animation-play-state: paused !important; }");
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, hoja];
    });
  }
  await ctx.route("**/*", (r) => (["GET", "HEAD", "OPTIONS"].includes(r.request().method()) ? r.continue() : r.abort()));
  return ctx;
}

/** Los trazos que el navegador está pintando (los de una ruta guardada oculta no cuentan). */
async function trazos(page: Page): Promise<Trazo[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement | SVGElement>("[data-trazo]")]
      .filter((el) => el.checkVisibility())
      .map((el, n) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const tipo = el.getAttribute("data-trazo") ?? "";
        const deTrazo = tipo === "linea" || tipo === "rayas" || tipo === "anillo" || tipo === "check";
        const color = deTrazo ? cs.stroke : el instanceof SVGElement ? cs.fill : cs.backgroundColor;
        // El anillo se cuenta en todo su SVG (la caja de un círculo no incluye el grosor del trazo) y
        // se compara con el arco de sus ATRIBUTOS, que no cambian aunque una animación tape el trazo.
        const svg = tipo === "anillo" && el instanceof SVGElement ? el.ownerSVGElement : null;
        const caja = svg ? svg.getBoundingClientRect() : r;
        let esperado = 0;
        if (svg) {
          const escala = caja.width / (svg.viewBox.baseVal.width || caja.width);
          const arco = Number(el.getAttribute("stroke-dasharray")) - Number(el.getAttribute("stroke-dashoffset"));
          esperado = Math.max(0, arco) * parseFloat(cs.strokeWidth) * escala * escala;
        }
        const maqueta = el instanceof HTMLElement ? el.offsetWidth * el.offsetHeight : 0;
        let opacidad = 1;
        for (let nodo: Element | null = el; nodo; nodo = nodo.parentElement) opacidad *= parseFloat(getComputedStyle(nodo).opacity);
        return {
          n,
          tipo,
          color,
          x: caja.x,
          y: caja.y,
          w: caja.width,
          h: caja.height,
          opacidad,
          esperado,
          ocupa: maqueta > 0 ? (r.width * r.height) / maqueta : 1,
          enPantalla: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
        };
      }),
  );
}

/** Cuenta, en la captura, los píxeles del color de cada trazo dentro de su caja. */
async function leer(page: Page, lector: Page, sinAnimaciones: boolean, medidos?: Trazo[]): Promise<Lectura[]> {
  const lista = medidos ?? (await trazos(page));
  const png = await page.screenshot({ scale: "css", animations: sinAnimaciones ? "disabled" : "allow" });
  const cuentas = await lector.evaluate(
    async ({ b64, lista }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const lienzo = document.createElement("canvas");
      lienzo.width = img.width;
      lienzo.height = img.height;
      const ctx = lienzo.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      return lista.map((m) => {
        const rgb = (m.color.match(/[\d.]+/g) ?? []).map(Number);
        const x0 = Math.max(0, Math.floor(m.x - 3));
        const y0 = Math.max(0, Math.floor(m.y - 3));
        const x1 = Math.min(img.width, Math.ceil(m.x + m.w + 3));
        const y1 = Math.min(img.height, Math.ceil(m.y + m.h + 3));
        if (rgb.length < 3 || x1 <= x0 || y1 <= y0) return { columnas: 0, pixeles: 0 };
        const ancho = x1 - x0;
        const datos = ctx.getImageData(x0, y0, ancho, y1 - y0).data;
        const columnas = new Uint8Array(ancho);
        let pixeles = 0;
        for (let i = 0; i < datos.length; i += 4) {
          const d = (datos[i] - rgb[0]) ** 2 + (datos[i + 1] - rgb[1]) ** 2 + (datos[i + 2] - rgb[2]) ** 2;
          if (d <= 48 * 48) {
            pixeles++;
            columnas[(i / 4) % ancho] = 1;
          }
        }
        return { columnas: columnas.reduce((a, b) => a + b, 0), pixeles };
      });
    },
    { b64: png.toString("base64"), lista },
  );
  return lista.map((m, i) => ({ ...m, ...cuentas[i] }));
}

const nombre = (ruta: string, m: Trazo) => `${ruta} · ${m.tipo} nº ${m.n} (${m.color}, ${Math.round(m.w)}×${Math.round(m.h)} px)`;

/** Antes de 1 s: toda línea tiene ya trazo. */
function conTrazo(ruta: string, lecturas: Lectura[]) {
  for (const m of lecturas.filter((x) => x.tipo === "linea")) {
    expect.soft(m.columnas, `${nombre(ruta, m)}: sin trazo antes de 1 s`).toBeGreaterThanOrEqual(TRAZO_MINIMO_PX);
  }
}

/** En reposo: cada trazo está entero y a toda su opacidad. */
function enteras(ruta: string, lecturas: Lectura[]) {
  for (const m of lecturas) {
    expect.soft(m.enPantalla, `${nombre(ruta, m)}: fuera de la vista, no se puede contar`).toBe(true);
    expect.soft(m.opacidad, `${nombre(ruta, m)}: opacidad en reposo`).toBeGreaterThan(0.99);
    if (m.tipo === "linea") expect.soft(m.columnas, `${nombre(ruta, m)}: largo dibujado en reposo`).toBeGreaterThanOrEqual(0.9 * m.w);
    // La línea de rayas pinta poco más de la mitad de su largo, y parte queda bajo la curva principal.
    if (m.tipo === "rayas") expect.soft(m.columnas, `${nombre(ruta, m)}: largo dibujado en reposo`).toBeGreaterThanOrEqual(0.15 * m.w);
    if (m.tipo === "anillo") expect.soft(m.pixeles, `${nombre(ruta, m)}: arco pintado en reposo`).toBeGreaterThanOrEqual(0.6 * m.esperado);
    // El check es un trazo en diagonal: en reposo cruza su caja de lado a lado.
    if (m.tipo === "check") expect.soft(m.columnas, `${nombre(ruta, m)}: largo dibujado en reposo`).toBeGreaterThanOrEqual(0.6 * m.w);
    if (m.tipo === "barra") expect.soft(m.ocupa, `${nombre(ruta, m)}: tamaño en reposo frente al de su maqueta`).toBeGreaterThan(0.9);
    // Barras y puntos de menos de 4 px se deshacen en el suavizado: para ellos vale la opacidad.
    if ((m.tipo === "barra" || m.tipo === "punto") && m.w >= 4 && m.h >= 4) {
      expect.soft(m.pixeles, `${nombre(ruta, m)}: superficie pintada en reposo`).toBeGreaterThanOrEqual(0.3 * m.w * m.h);
    }
  }
}

/** La dirección del Calendario en un día que tiene la `casilla` que se busca: este mes o el anterior. */
async function diaDelCalendario(page: Page, casilla: string): Promise<string | null> {
  const hoy = new Date();
  for (const atras of [0, 1]) {
    const mes = new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth() - atras, 1)).toISOString().slice(0, 7);
    await page.goto(`/calendario?ym=${mes}`, { waitUntil: "domcontentloaded" });
    const dia = await page
      .locator(casilla)
      .first()
      .getAttribute("data-f", { timeout: 10_000 })
      .catch(() => null);
    if (dia) return `/calendario?ym=${mes}&dia=${dia}`;
  }
  return null;
}

async function recorrer(browser: Browser, baseURL: string, condicion: Condicion) {
  const ctx = await contexto(browser, baseURL, condicion);
  const aparte = await browser.newContext();
  const lector = await aparte.newPage();
  const sinAnimaciones = condicion === "captura sin animaciones" || condicion === "pausa y captura sin animaciones";
  let medidas = 0;
  try {
    const rutas = PANTALLAS.filter(entra);
    for (const p of PANTALLAS_POR_ENLACE) {
      if (SOLO.length > 0 && !entra(p.desde) && !SOLO.some((s) => p.enlace.includes(`"${s}/`))) continue;
      const lista = await ctx.newPage();
      const desde = p.casilla ? await diaDelCalendario(lista, p.casilla) : p.desde;
      if (desde) await lista.goto(desde, { waitUntil: "domcontentloaded" });
      const href = await lista
        .locator(p.enlace)
        .first()
        .getAttribute("href", { timeout: 10_000 })
        .catch(() => null);
      await lista.close();
      if (href) rutas.push(href);
      else test.info().annotations.push({ type: "sin enlace", description: `${p.desde} no enlaza a ${p.que}` });
    }
    for (const ruta of rutas) {
      const page = await ctx.newPage();
      if (condicion === "reloj parado") {
        await pararElReloj(ctx, page);
      }
      await page.goto(ruta, { waitUntil: "commit" });
      const hay = await page
        .locator("[data-trazo]:visible")
        .first()
        .waitFor({ state: "visible", timeout: 15_000 })
        .then(
          () => true,
          () => false,
        );
      const llego = new URL(page.url()).pathname;
      if (!hay || llego !== ruta.split("?")[0]) {
        test.info().annotations.push({ type: "sin gráficas", description: llego === ruta.split("?")[0] ? ruta : `${ruta} acaba en ${llego}` });
        await page.close();
        continue;
      }
      const t0 = Date.now();
      await page.waitForTimeout(700);
      const pronto = await leer(page, lector, sinAnimaciones);
      expect.soft(Date.now() - t0, `${ruta}: la primera lectura cae dentro del primer segundo`).toBeLessThan(1000);
      conTrazo(ruta, pronto);
      await page.waitForTimeout(REPOSO_MS - (Date.now() - t0));
      const reposo = await leer(page, lector, sinAnimaciones);
      enteras(ruta, reposo);
      medidas += reposo.length;
      await page.close();
    }
  } finally {
    await ctx.close();
    await aparte.close();
  }
  test.skip(medidas === 0, "la cuenta no llega a ninguna pantalla con gráficas");
}

const CONDICIONES: Condicion[] = [
  "normal",
  "movimiento reducido",
  "animaciones CSS en pausa",
  "captura sin animaciones",
  "pausa y captura sin animaciones",
  "reloj parado",
];

for (const condicion of CONDICIONES) {
  test(`las gráficas están dibujadas al cargar, sin tocar nada: ${condicion}`, async ({ browser, baseURL }) => {
    test.setTimeout(180_000);
    await recorrer(browser, baseURL!, condicion);
  });
}

/* ─────────────────────────────────────────  Lo que no es gráfica: el contenido */

/** Pantallas cuyo contenido (filas, puntos, vacío) lleva `data-contenido`. */
const CON_CONTENIDO = ["/avisos"];

/** La tinta mínima de un texto para darlo por pintado: una letra suelta no llega. */
const TINTA_DE_TEXTO_PX = 40;

/** Cada pieza de contenido, con el color de lo que pinta: su texto, o su fondo si es un punto. */
async function contenido(page: Page): Promise<Trazo[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-contenido]")]
      .filter((el) => el.checkVisibility())
      .map((el, n) => {
        const r = el.getBoundingClientRect();
        const tipo = el.getAttribute("data-contenido") ?? "";
        // El texto que manda: el título de la fila o del vacío, no la letra gris de debajo.
        const conTexto = tipo === "punto" ? el : (el.querySelector<HTMLElement>("h2, h3, [class*='titulo']") ?? el);
        const cs = getComputedStyle(conTexto);
        const maqueta = el.offsetWidth * el.offsetHeight;
        let opacidad = 1;
        for (let nodo: Element | null = el; nodo; nodo = nodo.parentElement) opacidad *= parseFloat(getComputedStyle(nodo).opacity);
        return {
          n,
          tipo,
          color: tipo === "punto" ? cs.backgroundColor : cs.color,
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          opacidad,
          esperado: 0,
          ocupa: maqueta > 0 ? (r.width * r.height) / maqueta : 1,
          enPantalla: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
        };
      }),
  );
}

async function leerContenido(page: Page, lector: Page, sinAnimaciones: boolean): Promise<Lectura[]> {
  return leer(page, lector, sinAnimaciones, await contenido(page));
}

function pintado(ruta: string, lecturas: Lectura[], cuando: string) {
  for (const m of lecturas) {
    const que = `${ruta} · ${m.tipo} nº ${m.n} (${m.color}, ${Math.round(m.w)}×${Math.round(m.h)} px), ${cuando}`;
    expect.soft(m.enPantalla, `${que}: fuera de la vista, no se puede contar`).toBe(true);
    expect.soft(m.opacidad, `${que}: opacidad`).toBeGreaterThan(0.99);
    expect.soft(m.ocupa, `${que}: a su tamaño, sin encoger`).toBeGreaterThan(0.9);
    if (m.tipo === "punto") expect.soft(m.pixeles, `${que}: el punto está pintado`).toBeGreaterThanOrEqual(0.3 * m.w * m.h);
    else expect.soft(m.pixeles, `${que}: su texto está pintado`).toBeGreaterThanOrEqual(TINTA_DE_TEXTO_PX);
  }
}

for (const condicion of CONDICIONES) {
  test(`el contenido está dibujado al cargar, sin tocar nada: ${condicion}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ctx = await contexto(browser, baseURL!, condicion);
    const aparte = await browser.newContext();
    const lector = await aparte.newPage();
    const sinAnimaciones = condicion === "captura sin animaciones" || condicion === "pausa y captura sin animaciones";
    try {
      for (const ruta of CON_CONTENIDO) {
        const page = await ctx.newPage();
        if (condicion === "reloj parado") {
          await pararElReloj(ctx, page);
        }
        await page.goto(ruta, { waitUntil: "commit" });
        // Con avisos o sin ellos, algo tiene que haber: filas o el vacío.
        await page.locator("[data-contenido]").first().waitFor({ state: "attached", timeout: 15_000 });
        expect(new URL(page.url()).pathname, `${ruta}: la cuenta llega a la pantalla`).toBe(ruta);
        const t0 = Date.now();
        await page.waitForTimeout(700);
        const pronto = await leerContenido(page, lector, sinAnimaciones);
        expect.soft(pronto.length, `${ruta}: hay contenido antes de 1 s`).toBeGreaterThan(0);
        pintado(ruta, pronto, "antes de 1 s");
        await page.waitForTimeout(Math.max(0, REPOSO_MS - (Date.now() - t0)));
        const reposo = await leerContenido(page, lector, sinAnimaciones);
        expect.soft(reposo.length, `${ruta}: hay contenido en reposo`).toBeGreaterThan(0);
        pintado(ruta, reposo, "en reposo");
        test.info().annotations.push({ type: "contenido", description: `${ruta}: ${reposo.map((m) => m.tipo).join(", ")}` });
        await page.close();
      }
    } finally {
      await ctx.close();
      await aparte.close();
    }
  });
}

test("la entrada animada, llegando a Potencia con un toque: hay trazo antes de 1 s y la curva acaba entera", async ({ browser, baseURL }) => {
  const ctx = await contexto(browser, baseURL!, "normal");
  const aparte = await browser.newContext();
  const lector = await aparte.newPage();
  try {
    const page = await ctx.newPage();
    await page.goto("/analitica");
    const fila = page.getByRole("link", { name: /Potencia en bici/ });
    const hay = await fila.waitFor({ state: "visible", timeout: 15_000 }).then(
      () => true,
      () => false,
    );
    test.skip(!hay, "la cuenta no tiene curva de potencia");
    await page.waitForTimeout(REPOSO_MS);
    await fila.click();
    await page.waitForURL("**/analitica/potencia");
    await page.locator('[data-trazo="linea"]:visible').first().waitFor({ state: "visible", timeout: 15_000 });
    const t0 = Date.now();
    const animadas = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.hasAttribute("data-trazo")).length);
    test.info().annotations.push({ type: "entrada animada", description: `${animadas} trazos animándose al llegar` });
    await page.waitForTimeout(700);
    const pronto = await leer(page, lector, false);
    expect.soft(Date.now() - t0).toBeLessThan(1000);
    conTrazo("/analitica/potencia", pronto);
    await page.waitForTimeout(REPOSO_MS - (Date.now() - t0));
    enteras("/analitica/potencia", await leer(page, lector, false));
  } finally {
    await ctx.close();
    await aparte.close();
  }
});

/* ── El chat ──────────────────────────────────────────────────────────────
 *
 * La misma regla en las tres pantallas del chat (25-dic-2026): la lista de
 * conversaciones, la conversación con el entrenador y el chat del grupo. Aquí
 * no hay trazos que contar: lo que no puede faltar es la barra, el campo de
 * escribir, cada burbuja, cada separador de día y cada fila de la lista, y que
 * el esqueleto de carga haya dejado su sitio al contenido.
 *
 * Cada una de esas piezas lleva `data-pieza` (`barra`, `campo`, `burbuja`,
 * `dia`, `aviso`, `fila`). Se mira lo mismo que en las gráficas, lo que hay en
 * pantalla: la opacidad de toda su cadena, su tamaño frente al de su maqueta
 * (una entrada parada a medio `scale` la deja pequeña) y, en la captura, que
 * dentro de su caja haya TINTA (píxeles distintos del color que más se repite:
 * el texto, un icono, el borde de la burbuja contra la página). El fondo de la
 * burbuja no se exige: una foto, una tarjeta o un texto apretado lo tapan casi
 * entero. La burbuja nacía con una animación CSS desde opacidad 0: con el
 * reloj parado, el mensaje no se veía. Ahora está dibujada y su entrada es un añadido
 * (`components/chat/entrada.ts`).
 *
 * Mismas seis condiciones y mismo arnés. Una ruta a la que la cuenta no llega
 * (sin grupo, sin entrenador) se anota y se salta.
 */

const CHAT = [
  { ruta: "/grupo/mensajes", espera: '[data-pieza="fila"]' },
  { ruta: "/coach", espera: '[data-pieza="campo"]' },
  { ruta: "/grupo/chat", espera: '[data-pieza="campo"]' },
];

/** Lo mínimo para decir que dentro de una pieza hay algo escrito o dibujado. */
const TINTA_MINIMA_PX = 10;

type Pieza = {
  n: number;
  pieza: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacidad: number;
  /** Cuánto de su caja de maqueta ocupa en pantalla. */
  ocupa: number;
  /** Lo que dice el navegador: ni `visibility: hidden` ni `content-visibility`. */
  visible: boolean;
};

type LecturaDePieza = Pieza & { tinta: number };

/** Las piezas que caben enteras en la vista (lo que queda por encima del hilo, sin scroll, no se puede contar). */
async function piezas(page: Page): Promise<Pieza[]> {
  return page.evaluate(() => {
    const hilo = document.querySelector('[role="log"]')?.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>("[data-pieza]")]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => {
        const r = el.getBoundingClientRect();
        let opacidad = 1;
        for (let nodo: Element | null = el; nodo; nodo = nodo.parentElement) opacidad *= parseFloat(getComputedStyle(nodo).opacity);
        const maqueta = el.offsetWidth * el.offsetHeight;
        const enElHilo = hilo && el.closest('[role="log"]') ? r.top >= hilo.top - 1 && r.bottom <= hilo.bottom + 1 : true;
        const cabe = enElHilo && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
        const medida = {
          pieza: el.getAttribute("data-pieza") ?? "",
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          opacidad,
          ocupa: maqueta > 0 ? (r.width * r.height) / maqueta : 1,
          visible: el.checkVisibility({ visibilityProperty: true }),
        };
        return cabe ? [medida] : [];
      })
      .flat()
      .map((m, n) => ({ n, ...m }));
  });
}

/** Cuenta, en la captura, la tinta de cada pieza. */
async function leerPiezas(page: Page, lector: Page, sinAnimaciones: boolean): Promise<LecturaDePieza[]> {
  const lista = await piezas(page);
  const png = await page.screenshot({ scale: "css", animations: sinAnimaciones ? "disabled" : "allow" });
  const cuentas = await lector.evaluate(
    async ({ b64, lista }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const lienzo = document.createElement("canvas");
      lienzo.width = img.width;
      lienzo.height = img.height;
      const ctx = lienzo.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      return lista.map((m) => {
        const x0 = Math.max(0, Math.floor(m.x));
        const y0 = Math.max(0, Math.floor(m.y));
        const x1 = Math.min(img.width, Math.ceil(m.x + m.w));
        const y1 = Math.min(img.height, Math.ceil(m.y + m.h));
        if (x1 <= x0 || y1 <= y0) return { tinta: 0 };
        const datos = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        // El color que más se repite en la caja (a 5 bits por canal) es su fondo, sea el que sea.
        const veces = new Map<number, number>();
        for (let i = 0; i < datos.length; i += 4) {
          const k = ((datos[i] >> 3) << 10) | ((datos[i + 1] >> 3) << 5) | (datos[i + 2] >> 3);
          veces.set(k, (veces.get(k) ?? 0) + 1);
        }
        let comun = 0;
        let cuantas = 0;
        for (const [k, v] of veces) {
          if (v > cuantas) {
            comun = k;
            cuantas = v;
          }
        }
        const base = [((comun >> 10) & 31) << 3, ((comun >> 5) & 31) << 3, (comun & 31) << 3];
        let tinta = 0;
        for (let i = 0; i < datos.length; i += 4) {
          if ((datos[i] - base[0]) ** 2 + (datos[i + 1] - base[1]) ** 2 + (datos[i + 2] - base[2]) ** 2 > 48 * 48) tinta++;
        }
        return { tinta };
      });
    },
    { b64: png.toString("base64"), lista },
  );
  return lista.map((m, i) => ({ ...m, ...cuentas[i] }));
}

const nombreDePieza = (ruta: string, m: Pieza) => `${ruta} · ${m.pieza} nº ${m.n} (${Math.round(m.w)}×${Math.round(m.h)} px en ${Math.round(m.x)},${Math.round(m.y)})`;

/** Antes de 1 s: toda pieza tiene ya algo dentro. */
function conTinta(ruta: string, lecturas: LecturaDePieza[]) {
  for (const m of lecturas) expect.soft(m.tinta, `${nombreDePieza(ruta, m)}: vacía antes de 1 s`).toBeGreaterThanOrEqual(TINTA_MINIMA_PX);
}

/** En reposo: cada pieza está entera, a toda su opacidad y a su tamaño. */
function piezasEnteras(ruta: string, lecturas: LecturaDePieza[]) {
  for (const m of lecturas) {
    expect.soft(m.visible, `${nombreDePieza(ruta, m)}: oculta en reposo`).toBe(true);
    expect.soft(m.opacidad, `${nombreDePieza(ruta, m)}: opacidad en reposo`).toBeGreaterThan(0.99);
    expect.soft(m.ocupa, `${nombreDePieza(ruta, m)}: tamaño en reposo frente al de su maqueta`).toBeGreaterThan(0.9);
    expect.soft(m.tinta, `${nombreDePieza(ruta, m)}: sin nada dentro en reposo`).toBeGreaterThanOrEqual(TINTA_MINIMA_PX);
  }
}

async function recorrerElChat(browser: Browser, baseURL: string, condicion: Condicion) {
  const ctx = await contexto(browser, baseURL, condicion);
  const aparte = await browser.newContext();
  const lector = await aparte.newPage();
  const sinAnimaciones = condicion === "captura sin animaciones" || condicion === "pausa y captura sin animaciones";
  let medidas = 0;
  try {
    for (const { ruta, espera } of CHAT) {
      const page = await ctx.newPage();
      if (condicion === "reloj parado") {
        await pararElReloj(ctx, page);
      }
      await page.goto(ruta, { waitUntil: "commit" });
      // El contenido sustituye al esqueleto: la pieza que solo existe ya cargada.
      const hay = await page
        .locator(`${espera}:visible`)
        .first()
        .waitFor({ state: "visible", timeout: 15_000 })
        .then(
          () => true,
          () => false,
        );
      const llego = new URL(page.url()).pathname;
      if (!hay || llego !== ruta) {
        test.info().annotations.push({ type: "sin chat", description: llego === ruta ? ruta : `${ruta} acaba en ${llego}` });
        await page.close();
        continue;
      }
      const t0 = Date.now();
      await page.waitForTimeout(700);
      const pronto = await leerPiezas(page, lector, sinAnimaciones);
      expect.soft(Date.now() - t0, `${ruta}: la primera lectura cae dentro del primer segundo`).toBeLessThan(1000);
      conTinta(ruta, pronto);
      await page.waitForTimeout(REPOSO_MS - (Date.now() - t0));
      const reposo = await leerPiezas(page, lector, sinAnimaciones);
      piezasEnteras(ruta, reposo);
      expect.soft(await page.locator('[aria-busy="true"]:visible').count(), `${ruta}: no queda esqueleto de carga en reposo`).toBe(0);
      if (ruta !== "/grupo/mensajes") {
        for (const fija of ["barra", "campo"]) {
          expect.soft(reposo.filter((m) => m.pieza === fija).length, `${ruta}: la pieza «${fija}» está a la vista`).toBe(1);
        }
      }
      test.info().annotations.push({ type: "piezas", description: `${ruta}: ${reposo.length} (${reposo.filter((m) => m.pieza === "burbuja").length} burbujas)` });
      medidas += reposo.length;
      await page.close();
    }
  } finally {
    await ctx.close();
    await aparte.close();
  }
  test.skip(medidas === 0, "la cuenta no llega a ninguna pantalla del chat");
}

for (const condicion of CONDICIONES) {
  test(`el chat está dibujado al cargar, sin tocar nada: ${condicion}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    await recorrerElChat(browser, baseURL!, condicion);
  });
}

/* ═══════════════════════════════════════════════════════════════════════════
 * LA CAPA COMÚN — la entrada escalonada, las hojas, `.aparecer` y las gráficas
 * de `entra-en-pantalla`. Dibujadas por defecto; la entrada, solo si va a correr.
 * ═══════════════════════════════════════════════════════════════════════════ */

type EnVista = { que: string; opacidad: number; arriba: number; abajo: number; alto: number };

/** Cómo se ve cada pieza de `selector` que tiene caja: su opacidad (por la de todo lo de encima) y dónde está. */
async function enVista(page: Page, selector: string): Promise<EnVista[]> {
  return page.evaluate((selector) => {
    return [...document.querySelectorAll(selector)]
      .filter((el) => el.checkVisibility())
      .map((el) => {
        let opacidad = 1;
        for (let nodo: Element | null = el; nodo; nodo = nodo.parentElement) opacidad *= parseFloat(getComputedStyle(nodo).opacity);
        const r = el.getBoundingClientRect();
        const que = `<${el.tagName.toLowerCase()}> ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}`;
        return { que, opacidad, arriba: r.top, abajo: r.bottom, alto: innerHeight };
      });
  }, selector);
}

/** Apunta en la página si `atributo` llega a ponerse alguna vez: la prueba de que la entrada ha arrancado. */
async function apuntarSiSePone(page: Page, atributo: string) {
  await page.evaluate((atributo) => {
    const w = window as unknown as { __puesto?: boolean };
    w.__puesto = document.querySelector(`[${atributo}]`) != null;
    new MutationObserver(() => {
      if (document.querySelector(`[${atributo}]`)) w.__puesto = true;
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: [atributo] });
  }, atributo);
}
const sePuso = (page: Page) => page.evaluate(() => (window as unknown as { __puesto?: boolean }).__puesto === true);

/** Llega a `ruta` y dice si la pantalla es esa (la cuenta puede no tenerla). */
async function llegar(page: Page, ruta: string): Promise<boolean> {
  await page.goto(ruta, { waitUntil: "load" });
  const llego = new URL(page.url()).pathname;
  if (llego === ruta) return true;
  test.info().annotations.push({ type: "no llega", description: `${ruta} acaba en ${llego}` });
  return false;
}

// ── 1 · La entrada escalonada ───────────────────────────────────────────────

/** Pantallas cuya columna es una `<EntradaEscalonada>` (Hoy, Calendario, Grupo y Analítica ya no la usan). */
const ESCALONADAS = ["/actividades", "/ajustes", "/objetivos", "/ayuda", "/rutas", "/donde-entrenar"];
/** Los bloques que la entrada escalonada llegó a esconder: los seis primeros de cada columna. */
const BLOQUES = ".entrada-escalonada > :nth-child(-n + 6)";

/** Los bloques de `ruta` tal como se ven pasado el tiempo de la entrada; `null` si la cuenta no llega. */
async function bloquesDe(ctx: BrowserContext, ruta: string, parado: boolean): Promise<EnVista[] | null> {
  const page = await ctx.newPage();
  try {
    if (parado) await pararElReloj(ctx, page);
    if (!(await llegar(page, ruta))) return null;
    await page.waitForTimeout(1200);
    expect.soft(await page.locator("[data-entrando]").count(), `${ruta}: nadie lleva data-entrando${parado ? " con el reloj parado" : " en reposo"}`).toBe(0);
    return await enVista(page, BLOQUES);
  } finally {
    await page.close();
  }
}

test("los bloques de una pantalla están a la vista con el reloj parado", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  // La referencia: la misma pantalla en reposo, con todo en marcha. Un bloque puede ser invisible
  // a propósito (la barra de Ajustes, que solo sale al desplazar): se pide verlo IGUAL, no «a 1».
  const deReferencia = await contexto(browser, baseURL!, "normal");
  const aPrueba = await contexto(browser, baseURL!, "normal");
  let vistos = 0;
  try {
    for (const ruta of ESCALONADAS) {
      const referencia = await bloquesDe(deReferencia, ruta, false);
      const bloques = await bloquesDe(aPrueba, ruta, true);
      if (!referencia || !bloques) continue;
      expect.soft(bloques.length, `${ruta}: los mismos bloques a la vista que en reposo`).toBe(referencia.length);
      bloques.forEach((b, i) => {
        expect.soft(b.opacidad, `${ruta} · ${b.que}: opacidad del bloque frente a la de reposo`).toBeGreaterThan((referencia[i]?.opacidad ?? 1) - 0.01);
      });
      vistos += bloques.filter((b) => b.opacidad > 0.99).length;
    }
  } finally {
    await deReferencia.close();
    await aPrueba.close();
  }
  expect(vistos, "bloques a la vista").toBeGreaterThan(0);
});

/**
 * SIN JAVASCRIPT se mira el HTML tal como lo manda el servidor: que la columna no traiga el
 * atributo que escondía sus bloques (`data-entrando`, que antes venía puesto y solo JavaScript
 * quitaba) y que ningún bloque tenga la animación de la entrada ni otra opacidad que la suya.
 *
 * No se mide «a la vista» porque en las pantallas de la app la columna viaja en un trozo aparte
 * del HTML (el de `loading.tsx`), que sin JavaScript nadie coloca: eso es del reparto en trozos de
 * la carcasa, no de la entrada, y aquí no se toca. Lo que este caso guarda es que la entrada ya
 * no añade su propio «escondido hasta que corra un script».
 */
test("sin JavaScript y con el reloj parado, nada de la entrada escalonada esconde los bloques", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const ctx = await contexto(browser, baseURL!, "normal", { sinJavaScript: true });
  let medidos = 0;
  try {
    for (const ruta of ESCALONADAS) {
      const page = await ctx.newPage();
      await pararElReloj(ctx, page);
      if (await llegar(page, ruta)) {
        await page.waitForTimeout(600);
        const marcado = await page.evaluate((selector) => {
          return {
            columnas: document.querySelectorAll(".entrada-escalonada").length,
            entrando: document.querySelectorAll("[data-entrando]").length,
            bloques: [...document.querySelectorAll(selector)].map((el) => {
              const estilo = getComputedStyle(el);
              return { que: `<${el.tagName.toLowerCase()}> ${String(el.className).slice(0, 40)}`, animacion: estilo.animationName, opacidad: estilo.opacity, suya: (el as HTMLElement).style.opacity };
            }),
          };
        }, BLOQUES);
        expect.soft(marcado.entrando, `${ruta}: el servidor no manda data-entrando`).toBe(0);
        for (const b of marcado.bloques) {
          expect.soft(b.animacion, `${ruta} · ${b.que}: sin la animación de la entrada`).not.toContain("entrada-escalonada");
          // La opacidad que le pone la hoja de estilos: quien la trae puesta a mano (un `style`) no cuenta.
          if (b.suya === "") expect.soft(Number(b.opacidad), `${ruta} · ${b.que}: opacidad`).toBeGreaterThan(0.99);
        }
        medidos += marcado.bloques.length;
      }
      await page.close();
    }
  } finally {
    await ctx.close();
  }
  expect(medidos, "bloques medidos en el HTML del servidor").toBeGreaterThan(0);
});

test("la entrada escalonada sigue viva: al entrar en una pantalla con un toque se pone y se quita sola", async ({ browser, baseURL }) => {
  const ctx = await contexto(browser, baseURL!, "normal");
  try {
    const page = await ctx.newPage();
    const fila = page.locator('a[href="/ayuda"]:visible').first();
    const hay =
      (await llegar(page, "/ajustes")) &&
      (await fila.waitFor({ state: "visible", timeout: 15_000 }).then(
        () => true,
        () => false,
      ));
    test.skip(!hay, "la cuenta no llega a Ajustes o Ajustes no enlaza a la ayuda");
    await page.waitForTimeout(REPOSO_MS);
    await apuntarSiSePone(page, "data-entrando");
    await fila.scrollIntoViewIfNeeded();
    await fila.click();
    await page.waitForURL("**/ayuda");
    await page.locator(BLOQUES).first().waitFor({ state: "attached", timeout: 15_000 });
    await page.waitForTimeout(1500);
    expect.soft(await sePuso(page), "la pantalla nueva arrancó su entrada").toBe(true);
    expect.soft(await page.locator("[data-entrando]").count(), "y al acabar no queda puesta").toBe(0);
    for (const b of await enVista(page, BLOQUES)) expect.soft(b.opacidad, `/ayuda · ${b.que}: opacidad en reposo`).toBeGreaterThan(0.99);
  } finally {
    await ctx.close();
  }
});

// ── 3 · Las hojas ───────────────────────────────────────────────────────────

/** Pantallas con un botón que abre una hoja (`aria-haspopup="dialog"`): vale la primera que lo tenga. */
const CON_HOJA = ["/analitica/potencia", "/analitica/carrera", "/analitica/volumen", "/analitica/zonas", "/grupo", "/"];

for (const parado of [true, false]) {
  test(`una hoja abierta y su fondo están a la vista: ${parado ? "reloj parado" : "normal"}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ctx = await contexto(browser, baseURL!, "normal", { alto: 812 });
    let abierta = false;
    try {
      for (const ruta of CON_HOJA) {
        const page = await ctx.newPage();
        if (parado) await pararElReloj(ctx, page);
        const boton = page.locator('button[aria-haspopup="dialog"]:visible').first();
        const hay =
          (await llegar(page, ruta)) &&
          (await boton.waitFor({ state: "visible", timeout: 8_000 }).then(
            () => true,
            () => false,
          ));
        if (hay) {
          await page.waitForTimeout(REPOSO_MS);
          await apuntarSiSePone(page, "data-hoja-entrando");
          await boton.scrollIntoViewIfNeeded();
          await boton.click();
          await page.locator('[role="dialog"]').first().waitFor({ state: "attached", timeout: 8_000 });
          await page.waitForTimeout(900);
          const [hoja] = await enVista(page, '[data-capa-hoja] [role="dialog"]');
          const [fondo] = await enVista(page, '[data-capa-hoja] > button[aria-label="Cerrar"]');
          expect.soft(hoja, `${ruta}: la hoja tiene caja`).toBeTruthy();
          expect.soft(fondo, `${ruta}: el fondo tiene caja`).toBeTruthy();
          if (hoja && fondo) {
            expect.soft(hoja.opacidad, `${ruta}: opacidad de la hoja`).toBeGreaterThan(0.99);
            expect.soft(hoja.arriba, `${ruta}: la hoja empieza dentro de la pantalla`).toBeLessThan(hoja.alto - 40);
            expect.soft(hoja.abajo, `${ruta}: la hoja acaba en el borde de abajo`).toBeLessThanOrEqual(hoja.alto + 1);
            expect.soft(fondo.opacidad, `${ruta}: opacidad del fondo`).toBeGreaterThan(0.99);
          }
          expect.soft(await page.locator("[data-hoja-entrando]").count(), `${ruta}: la entrada no queda puesta`).toBe(0);
          // Parado, la entrada ni arranca; en marcha, tiene que haber arrancado.
          expect.soft(await sePuso(page), `${ruta}: ¿arrancó la entrada?`).toBe(!parado);
          abierta = true;
        }
        await page.close();
        if (abierta) break;
      }
    } finally {
      await ctx.close();
    }
    test.skip(!abierta, "la cuenta no llega a ninguna pantalla con un botón que abra una hoja");
  });
}

// ── 4 · `.aparecer` ─────────────────────────────────────────────────────────

/**
 * Pantallas con un menú «Más acciones» (`MenuDeAcciones`), que entra con
 * `.aparecer` al abrirlo. Zonas y Dónde entrenar, que la llevaban en el panel
 * de debajo de sus pestañas, tienen ahora su propio caso (4 bis).
 */
const CON_APARECER = ["/objetivos", "/rutas", "/integraciones"];

for (const parado of [true, false]) {
  test(`lo que lleva .aparecer está a la vista: ${parado ? "reloj parado" : "normal"}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ctx = await contexto(browser, baseURL!, "normal");
    let vistas = 0;
    try {
      for (const ruta of CON_APARECER) {
        const page = await ctx.newPage();
        if (parado) await pararElReloj(ctx, page);
        const boton = page.locator('button[aria-haspopup="menu"]:visible').first();
        const hay =
          (await llegar(page, ruta)) &&
          (await boton.waitFor({ state: "visible", timeout: 8_000 }).then(
            () => true,
            () => false,
          ));
        if (hay) {
          await page.waitForTimeout(900);
          const enMarcha = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--reloj-en-marcha").trim());
          expect.soft(enMarcha, `${ruta}: --reloj-en-marcha`).toBe(parado ? "0" : "1");
          await boton.click();
          await page.locator(".aparecer").first().waitFor({ state: "attached", timeout: 8_000 });
          await page.waitForTimeout(900);
          const lo = await enVista(page, ".aparecer");
          for (const p of lo) expect.soft(p.opacidad, `${ruta} · ${p.que}: opacidad`).toBeGreaterThan(0.99);
          vistas += lo.length;
        }
        await page.close();
      }
    } finally {
      await ctx.close();
    }
    test.skip(vistas === 0, "la cuenta no llega a ninguna pantalla con .aparecer");
  });
}

// ── 4 bis · El panel de debajo de un selector de pestañas ───────────────────

/** El panel (`.panel` del kit de Ajustes) y la pestaña que lo cambia. */
const CON_PANEL = [
  { ruta: "/zonas", otra: '[role="tablist"] [role="tab"][aria-selected="false"]:visible' },
  { ruta: "/donde-entrenar", otra: 'a[href="/donde-entrenar?en=interior"]:visible' },
];
const PANEL = '[class*="_panel"]';

for (const parado of [true, false]) {
  test(`el panel de unas pestañas está a la vista, al cargar y al cambiar: ${parado ? "reloj parado" : "normal"}`, async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const ctx = await contexto(browser, baseURL!, "normal");
    let vistas = 0;
    try {
      for (const { ruta, otra } of CON_PANEL) {
        const page = await ctx.newPage();
        if (parado) await pararElReloj(ctx, page);
        const pestana = page.locator(otra).first();
        const hay =
          (await llegar(page, ruta)) &&
          (await pestana.waitFor({ state: "visible", timeout: 8_000 }).then(
            () => true,
            () => false,
          ));
        if (hay) {
          await page.waitForTimeout(900);
          const alCargar = await enVista(page, PANEL);
          expect.soft(alCargar.length, `${ruta}: hay panel al cargar`).toBeGreaterThan(0);
          for (const p of alCargar) expect.soft(p.opacidad, `${ruta} · ${p.que}: opacidad al cargar`).toBeGreaterThan(0.99);
          await apuntarSiSePone(page, "data-entrada-viva");
          await pestana.click();
          await page.waitForTimeout(1500);
          const tras = await enVista(page, PANEL);
          expect.soft(tras.length, `${ruta}: hay panel tras cambiar de pestaña`).toBeGreaterThan(0);
          for (const p of tras) expect.soft(p.opacidad, `${ruta} · ${p.que}: opacidad tras cambiar de pestaña`).toBeGreaterThan(0.99);
          expect.soft(tras[0]?.que, `${ruta}: el panel es otro`).not.toBe(alCargar[0]?.que);
          expect.soft(await page.locator(`${PANEL}[data-entrada-viva]`).count(), `${ruta}: la entrada no queda puesta`).toBe(0);
          // Parado, la entrada ni arranca; en marcha, tiene que haber arrancado.
          expect.soft(await sePuso(page), `${ruta}: ¿arrancó la entrada?`).toBe(!parado);
          vistas += tras.length;
        }
        await page.close();
      }
    } finally {
      await ctx.close();
    }
    test.skip(vistas === 0, "la cuenta no llega a ninguna pantalla con pestañas y panel");
  });
}

// ── 5 · Las gráficas de `entra-en-pantalla` ─────────────────────────────────

/** Pantallas con una gráfica envuelta en `EntradaDeGrafica` fuera del detalle de una actividad. */
const CON_ENTRA_EN_PANTALLA = ["/actividades"];

test("las gráficas de entra-en-pantalla no esperan escondidas con el reloj parado, tampoco bajo la pantalla", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  // Pantalla baja a propósito: lo que queda por debajo es justo lo que se ponía «en espera».
  const ctx = await contexto(browser, baseURL!, "normal", { alto: 420 });
  let medidas = 0;
  try {
    for (const ruta of CON_ENTRA_EN_PANTALLA) {
      const page = await ctx.newPage();
      await pararElReloj(ctx, page);
      const hay =
        (await llegar(page, ruta)) &&
        (await page
          .locator("[data-entra]")
          .first()
          .waitFor({ state: "attached", timeout: 8_000 })
          .then(
            () => true,
            () => false,
          ));
      if (hay) {
        await page.waitForTimeout(900);
        const marcas = await enVista(page, "[data-entra]");
        for (const m of marcas) expect.soft(m.opacidad, `${ruta} · ${m.que}: opacidad de la pieza`).toBeGreaterThan(0.99);
        expect.soft(await page.locator('[data-entrada="espera"], [data-entrada="entra"]').count(), `${ruta}: ninguna gráfica en espera ni a medio entrar`).toBe(0);
        medidas += marcas.length;
      } else {
        test.info().annotations.push({ type: "sin gráficas", description: ruta });
      }
      await page.close();
    }
  } finally {
    await ctx.close();
  }
  test.skip(medidas === 0, "la cuenta no tiene gráficas de entra-en-pantalla fuera del detalle");
});

import { test } from "@playwright/test";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * capturas-anchos — el arnés para MIRAR la app antes de rediseñarla.
 *
 * La app del atleta se hizo mobile-first y hoy solo tiene chrome de móvil.
 * Antes de tocar una sola clase de Tailwind hay que ver qué pasa exactamente
 * cuando ese chrome se estira a 834 y a 1440 píxeles. Este fichero hace dos
 * cosas, y ninguna de las dos es "probar":
 *
 *   1. CAPTURAR — recorre todas las rutas a cada uno de los tres anchos y deja
 *      una captura de página completa en diseno/capturas-anchos/<ancho>/.
 *      Corre en `movil`, `tablet` y `escritorio`.
 *
 *   2. MEDIR — a ancho `escritorio`, vuelca a tests/reports/anchos.json cuatro
 *      números por ruta que son la LÍNEA BASE del rediseño: cuánto mide el
 *      contenedor de contenido, si algo se pasa de 1200 px, cuántos caracteres
 *      tiene la línea de texto más larga que llega a pintarse, y si la barra de
 *      pestañas táctil sigue ahí abajo ocupando el borde de la pantalla.
 *
 * POR QUÉ NO FALLA NUNCA
 * ──────────────────────
 * Su trabajo es documentar, no juzgar. Una ruta que redirige a /sin-vincular,
 * una que se queda vacía porque el atleta demo no tiene datos esa semana, una
 * que revienta al compilar: las tres son información útil sobre el estado de
 * partida y las tres se registran y se sigue. Si este spec fallara, un fallo en
 * la ruta tercera nos dejaría sin ver las once siguientes — que es exactamente
 * lo contrario de lo que necesitamos.
 *
 * POR QUÉ EL ANCHO SALE DEL NOMBRE DEL PROYECTO
 * ─────────────────────────────────────────────
 * El spec no declara viewports: los lee de `testInfo.project.name`. Así el
 * ancho vive en un único sitio (playwright.config.ts) y la carpeta de salida no
 * puede desincronizarse del viewport con el que se hizo la captura. El precio
 * es que hay que saltarse los proyectos que no son un ancho — el viejo
 * `chromium` también hace match con e2e/*.spec.ts — y eso se hace abajo.
 *
 * Correr:
 *   npx playwright test tests/e2e/capturas-anchos.spec.ts --project=movil
 *   npx playwright test tests/e2e/capturas-anchos.spec.ts --project=tablet
 *   npx playwright test tests/e2e/capturas-anchos.spec.ts --project=escritorio
 */

/** Los tres proyectos que SON un ancho del rediseño. El resto se salta. */
const ANCHOS_DEL_REDISENO: readonly string[] = ["movil", "tablet", "escritorio"];

/**
 * Todas las rutas navegables de la app, en el orden en que un atleta se las
 * encuentra. Incluye a propósito las dos que no llevan el shell de pestañas
 * (/privacidad es pública y /sin-vincular es el callejón de la cuenta sin
 * vincular): el rediseño tiene que responder también por ellas.
 */
const RUTAS: readonly string[] = [
  "/",
  "/calendario",
  "/analitica",
  "/objetivos",
  "/coach",
  "/zonas",
  "/actividades",
  "/ajustes",
  "/perfil",
  "/ajustes/disponibilidad",
  "/instalaciones",
  "/tramos",
  "/privacidad",
  "/sin-vincular",
];

/** El umbral del medidor: por encima de esto una caja está estirada, no ancha. */
const UMBRAL_ANCHO_PX = 1200;

/**
 * El tope DURO del contrato (§8): «ningún elemento más ancho de 1440px». Es
 * distinto del umbral de arriba, que es un olfateador de cajas estiradas: a
 * 1440 de ventana el propio shell mide 1440 y eso no es un fallo, es el
 * viewport. Lo que sí lo es, es algo que se pase de aquí.
 */
const TOPE_CONTRATO_PX = 1440;

/**
 * Nombre de fichero para una ruta. "/" no puede ser un nombre de fichero y una
 * ruta anidada no debe crear carpetas: se aplana con guiones.
 */
function nombreDeArchivo(ruta: string): string {
  if (ruta === "/") return "inicio";
  return ruta.replace(/^\//, "").replace(/\//g, "-");
}

/** Espera a que la página se asiente: fuentes cargadas + margen para hidratar. */
async function esperarAQueSeAsiente(
  page: import("@playwright/test").Page,
): Promise<void> {
  try {
    await page.evaluate(() => document.fonts?.ready);
  } catch {
    // document.fonts no existe, o la evaluación se cortó por una navegación.
    // Da igual: el margen fijo de abajo cubre el caso.
  }
  // Margen fijo en vez de networkidle: el dev server mantiene abierto el socket
  // de HMR, así que en desarrollo networkidle no dispara nunca.
  await page.waitForTimeout(2_500);
}

/**
 * Techo de altura para una captura. Chromium empieza a devolver imágenes
 * cortadas mucho más arriba de su límite teórico; 12000 px es alto de sobra
 * para cualquier pantalla de esta app y deja margen de seguridad.
 */
const TOPE_ALTO_CAPTURA_PX = 12_000;

/**
 * Cuánto habría que crecer el viewport para VER LA PANTALLA ENTERA — o null si
 * no hace falta.
 *
 * POR QUÉ ESTO EXISTE (el fallo que casi se cuela)
 * ────────────────────────────────────────────────
 * `fullPage: true` captura el DOCUMENTO entero, y el documento de esta app no
 * scrollea: `.shell` es `height:100%` + `overflow:hidden` y quien scrollea es
 * un div interno (`.scroll`, `overflow-y:auto`). Para el navegador el documento
 * mide exactamente un viewport, así que `fullPage` devolvía imágenes de 390×844
 * para las doce rutas del shell — todo lo que hay bajo la línea de flotación se
 * perdía. Se detectó comparando las cabeceras IHDR de los PNG: las doce rutas
 * del shell medían clavado el viewport y solo /privacidad (que vive fuera del
 * shell y sí scrollea el documento) salía de 3075 px de alto.
 *
 * La salida es crecer el viewport hasta que quepa todo y disparar entonces: al
 * crecer la ventana crece `.shell` con ella, `.scroll` deja de desbordar y la
 * pantalla se ve entera en una sola imagen. El ANCHO no se toca nunca — es la
 * única variable que este arnés mide, y falsearlo invalidaría todo lo demás.
 *
 * Se ignoran <html> y <body> a propósito: el scroll a nivel de documento ya lo
 * resuelve `fullPage` sin ayuda de nadie.
 */
async function alturaParaVerloTodo(
  page: import("@playwright/test").Page,
): Promise<number | null> {
  return page.evaluate(() => {
    let oculto = 0;
    for (const el of Array.from(document.querySelectorAll("*"))) {
      if (el.tagName === "HTML" || el.tagName === "BODY") continue;
      const cs = getComputedStyle(el);
      if (!/^(auto|scroll|overlay)$/.test(cs.overflowY)) continue;
      const desbordado = el.scrollHeight - el.clientHeight;
      if (desbordado > oculto) oculto = desbordado;
    }
    // Un par de píxeles de diferencia son redondeo, no contenido escondido.
    if (oculto <= 2) return null;
    return Math.ceil(window.innerHeight + oculto);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 1) CAPTURAS POR RUTA Y POR ANCHO
// ─────────────────────────────────────────────────────────────────────────────

test.describe("capturas por ancho", () => {
  test("captura todas las rutas al ancho de este proyecto", async ({
    page,
    baseURL,
  }, testInfo) => {
    const ancho = testInfo.project.name;
    test.skip(
      !ANCHOS_DEL_REDISENO.includes(ancho),
      `El proyecto '${ancho}' no es uno de los tres anchos del rediseño (${ANCHOS_DEL_REDISENO.join(", ")}).`,
    );

    // El dev server compila cada ruta la primera vez que se pide: catorce rutas
    // a estrenar pueden pasar tranquilamente de los cinco minutos.
    test.setTimeout(20 * 60_000);

    const viewport = page.viewportSize();
    const destino = path.resolve(
      process.cwd(),
      "diseno",
      "capturas-anchos",
      ancho,
    );

    // Limpiar SOLO la carpeta de este ancho: una captura vieja de una ruta que
    // hoy ya no existe se quedaría ahí mintiendo.
    await fs.rm(destino, { recursive: true, force: true });
    await fs.mkdir(destino, { recursive: true });

    const bitacora: string[] = [];

    for (const ruta of RUTAS) {
      const archivo = path.join(destino, `${nombreDeArchivo(ruta)}.png`);
      let nota = "";

      try {
        await page.goto(ruta, {
          waitUntil: "domcontentloaded",
          timeout: 120_000,
        });
        await esperarAQueSeAsiente(page);

        const destinoReal = new URL(page.url()).pathname;
        if (destinoReal !== ruta) {
          nota = `redirige → ${destinoReal}`;
        }

        // Crecer la ventana hasta que quepa la pantalla entera, si hace falta.
        // El porqué largo está en alturaParaVerloTodo(): sin esto, las rutas
        // del shell salían cortadas a la altura del viewport.
        const necesaria = await alturaParaVerloTodo(page);
        let altoUsado = viewport?.height ?? 0;
        if (viewport && necesaria !== null && necesaria > viewport.height) {
          altoUsado = Math.min(necesaria, TOPE_ALTO_CAPTURA_PX);
          await page.setViewportSize({
            width: viewport.width,
            height: altoUsado,
          });
          // Al crecer la ventana puede entrar en juego contenido que se cargaba
          // en diferido, y el layout necesita un instante para reasentarse.
          await page.waitForTimeout(700);
          nota = [
            nota,
            `ventana ampliada a ${altoUsado}px para verla entera${necesaria > TOPE_ALTO_CAPTURA_PX ? ` — RECORTADA, pedía ${necesaria}px` : ""}`,
          ]
            .filter(Boolean)
            .join("; ");
        }

        await page.screenshot({
          path: archivo,
          fullPage: true,
          // `animations: "disabled"` congela transiciones y animaciones CSS: sin
          // esto, dos capturas de la misma pantalla salen distintas según en qué
          // fotograma de un fundido se disparó el obturador.
          animations: "disabled",
          caret: "hide",
        });

        // Devolver la ventana a su tamaño canónico ANTES de la ruta siguiente:
        // si no, la primera ruta alta contagiaría su altura a todas las demás.
        if (viewport && altoUsado !== viewport.height) {
          await page.setViewportSize(viewport);
        }

        const { size } = await fs.stat(archivo);
        bitacora.push(
          `  ✓ ${ruta.padEnd(15)} → ${path.basename(archivo).padEnd(20)} ${(size / 1024).toFixed(0)} KB${nota ? `  (${nota})` : ""}`,
        );
      } catch (e) {
        const motivo = (e as Error).message.split("\n")[0];
        bitacora.push(`  ✗ ${ruta.padEnd(15)} → SIN CAPTURA: ${motivo}`);
      }
    }

    console.log(
      `\n=== CAPTURAS · ancho '${ancho}' (${viewport?.width}×${viewport?.height}) ===`,
    );
    console.log(`  base: ${baseURL}`);
    for (const linea of bitacora) console.log(linea);
    console.log(`\n  Carpeta: ${destino}\n`);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 2) MEDIDOR DE DAÑO
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que el medidor devuelve por ruta. Todas las medidas en píxeles CSS. */
interface MedidaRuta {
  ruta: string;
  estado: "ok" | "redirigida" | "error";
  urlFinal: string;
  nota?: string;
  contenedorPrincipal: {
    /** Cómo se localizó — importa saberlo: hoy no hay <main> en ninguna ruta. */
    encontradoPor: string;
    descriptor: string;
    anchoPx: number;
    /** El max-width computado. "none" es la señal de que nada frena la columna. */
    maxWidth: string;
  } | null;
  elementosMasAnchosDelUmbral: {
    umbralPx: number;
    hay: boolean;
    cuantos: number;
    anchoMaximoPx: number;
    muestra: Array<{ descriptor: string; anchoPx: number }>;
  };
  lineaDeTextoMasLarga: {
    caracteres: number;
    anchoPx: number;
    muestra: string;
    /** true si hubo que cortar el recorrido por tamaño (ver TOPE_CARACTERES). */
    truncado: boolean;
  };
  /** CONTRATO §8: «ningún elemento más ancho de 1440px». */
  elementosPorEncimaDelTope: {
    topePx: number;
    hay: boolean;
    cuantos: number;
    muestra: Array<{ descriptor: string; anchoPx: number }>;
  };
  barraPestanasInferior: {
    existe: boolean;
    visible: boolean;
    ancladaAbajo: boolean;
    position: string;
    altoPx: number;
    anchoPx: number;
  };
  /** CONTRATO §8: a ≥1024 se ve la lateral y no las pestañas; debajo, al revés. */
  barraLateral: {
    existe: boolean;
    visible: boolean;
    anchoPx: number;
    display: string;
  };
  desbordeHorizontal: boolean;
  anchoDocumentoPx: number;
}

/** Lo que devuelve la medición dentro de la página (todo menos la identidad). */
type MedicionEnPagina = Omit<MedidaRuta, "ruta" | "estado" | "urlFinal" | "nota">;

/** Relleno para las rutas que no se pudieron medir: la fila existe igual. */
function medicionVacia(): MedicionEnPagina {
  return {
    contenedorPrincipal: null,
    elementosMasAnchosDelUmbral: {
      umbralPx: UMBRAL_ANCHO_PX,
      hay: false,
      cuantos: 0,
      anchoMaximoPx: 0,
      muestra: [],
    },
    lineaDeTextoMasLarga: {
      caracteres: 0,
      anchoPx: 0,
      muestra: "",
      truncado: false,
    },
    elementosPorEncimaDelTope: {
      topePx: TOPE_CONTRATO_PX,
      hay: false,
      cuantos: 0,
      muestra: [],
    },
    barraPestanasInferior: {
      existe: false,
      visible: false,
      ancladaAbajo: false,
      position: "",
      altoPx: 0,
      anchoPx: 0,
    },
    barraLateral: { existe: false, visible: false, anchoPx: 0, display: "" },
    desbordeHorizontal: false,
    anchoDocumentoPx: 0,
  };
}

test.describe("medidor de daño", () => {
  test("mide la app al ancho de este proyecto", async ({ page }, testInfo) => {
    const ancho = testInfo.project.name;
    // Antes solo corría a 'escritorio', que es donde el daño de PARTIDA se
    // veía. Después del rediseño eso ya no basta: el contrato §8 pide las
    // mismas cuatro comprobaciones —medida de 90 caracteres, tope de 1440px,
    // pestañas vs. lateral, desborde— POR ANCHO. Un medidor que solo mira
    // 1440 no puede decir nada de los otros dos escalones.
    test.skip(
      !ANCHOS_DEL_REDISENO.includes(ancho),
      `El proyecto '${ancho}' no es uno de los tres anchos del rediseño.`,
    );
    test.setTimeout(20 * 60_000);

    const viewport = page.viewportSize();
    const medidas: MedidaRuta[] = [];

    for (const ruta of RUTAS) {
      let estado: MedidaRuta["estado"] = "ok";
      let urlFinal = ruta;
      let nota: string | undefined;

      try {
        await page.goto(ruta, {
          waitUntil: "domcontentloaded",
          timeout: 120_000,
        });
        await esperarAQueSeAsiente(page);

        urlFinal = page.url();
        const destinoReal = new URL(urlFinal).pathname;
        if (destinoReal !== ruta) {
          estado = "redirigida";
          nota = `redirige a ${destinoReal}`;
        }
      } catch (e) {
        // Ni siquiera se pudo navegar. Se registra la fila con lo que se sabe y
        // se sigue: perder las once rutas siguientes por culpa de una sería
        // exactamente el fallo que este arnés existe para evitar.
        medidas.push({
          ruta,
          estado: "error",
          urlFinal,
          nota: `navegación falló: ${(e as Error).message.split("\n")[0]}`,
          ...medicionVacia(),
        });
        continue;
      }

      // ── La medición ocurre DENTRO de la página ─────────────────────────────
      // Todo lo que se mide (rects, estilos computados, cajas de línea) solo
      // existe en el navegador. De vuelta cruzan números ya cocinados, no nodos.
      let medido: MedicionEnPagina;
      try {
        medido = (await page.evaluate(([UMBRAL, TOPE]: [number, number]) => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;

          /** Etiqueta legible de un elemento, para poder buscarlo en el código. */
          const describir = (el: Element): string => {
            const tag = el.tagName.toLowerCase();
            const id = el.id ? `#${el.id}` : "";
            const clases =
              typeof el.className === "string" && el.className.trim()
                ? `.${el.className.trim().split(/\s+/).slice(0, 4).join(".")}`
                : "";
            const etiqueta = el.getAttribute("aria-label");
            const aria = etiqueta ? `[aria-label="${etiqueta}"]` : "";
            return `${tag}${id}${aria}${clases}`.slice(0, 140);
          };

          // ── La barra de pestañas, que además sirve de ancla estructural ────
          // Se busca primero por su aria-label real (AppShell la pinta con
          // aria-label="Navegación principal"); si el rediseño se la lleva por
          // delante, el segundo intento la reconoce por su forma: un <nav> ancho
          // pegado al borde inferior del viewport.
          const barra: Element | null =
            document.querySelector('nav[aria-label="Navegación principal"]') ??
            Array.from(document.querySelectorAll("nav")).find((n) => {
              const r = n.getBoundingClientRect();
              return (
                r.height > 0 &&
                Math.abs(r.bottom - vh) <= 4 &&
                r.width >= vw * 0.6
              );
            }) ??
            null;

          // Nodos que nunca son "contenido": o no pintan nada, o son full-width
          // por definición y solo añadirían el mismo ruido a todas las rutas.
          const IGNORAR = new Set([
            "HTML",
            "BODY",
            "HEAD",
            "SCRIPT",
            "STYLE",
            "LINK",
            "META",
            "TITLE",
            "NEXT-ROUTE-ANNOUNCER",
          ]);

          // ── 1) Contenedor de contenido de LA PÁGINA ───────────────────────
          //
          // CRITERIO (arreglado 27-ago, tras el rediseño). Lo que se mide es
          // el lienzo que pinta `<Page>` (components/layout/layouts.tsx), que
          // en el DOM es un div cuya lista de clases contiene el nombre que el
          // CSS module exporta para `.page`: `layouts-module__<hash>__page`.
          //
          // POR QUÉ CAMBIA. La cascada anterior caía siempre en su tercer
          // escalón —"el hermano <div> de la barra de pestañas dentro del
          // shell"— porque esta app no tiene <main> en ninguna ruta. Ese
          // escalón dejó de valer en cuanto el rediseño montó la barra
          // lateral: `.sidebarSlot` es ahora el PRIMER hijo <div> de `.shell`,
          // así que `find()` lo devolvía a él y el medidor informaba de un
          // "contenedor principal" de 240px en las doce rutas con shell. La
          // heurística no se afina: se sustituye por la identidad. Buscar la
          // clase de `<Page>` no depende del orden de los hijos del shell, y
          // es literalmente la definición de "el contenedor de contenido de la
          // página" que el contrato usa.
          const ES_CLASE_PAGE = /^layouts-module__[A-Za-z0-9_-]+__page$/;
          const ES_CLASE_SCROLL = /^shell-module__[A-Za-z0-9_-]+__scroll$/;
          const clasesDe = (el: Element): string[] =>
            typeof el.className === "string" && el.className.trim()
              ? el.className.trim().split(/\s+/)
              : [];

          const paginas = Array.from(
            document.querySelectorAll('[class*="__page"]'),
          ).filter((el) => clasesDe(el).some((c) => ES_CLASE_PAGE.test(c)));

          let contenedor: Element | null = paginas[0] ?? null;
          let encontradoPor = contenedor
            ? `<Page> (layouts.module .page)${paginas.length > 1 ? ` — OJO: ${paginas.length} en la misma ruta` : ""}`
            : "";

          if (!contenedor) {
            const semantico =
              document.querySelector("main") ??
              document.querySelector('[role="main"]');
            if (semantico) {
              contenedor = semantico;
              encontradoPor =
                semantico.tagName === "MAIN" ? "<main>" : '[role="main"]';
            }
          }

          if (!contenedor) {
            // Ruta sin `<Page>`: se mide el área de scroll del shell, pero
            // localizada por SU clase y no por su posición entre hermanos —
            // que es exactamente lo que la barra lateral rompió.
            const scrollShell = Array.from(
              document.querySelectorAll('[class*="__scroll"]'),
            ).find((el) => clasesDe(el).some((c) => ES_CLASE_SCROLL.test(c)));
            if (scrollShell) {
              contenedor = scrollShell;
              encontradoPor =
                "área de scroll del AppShell — ESTA RUTA NO USA <Page>";
            }
          }

          if (!contenedor) {
            // Último recurso, para las rutas que viven fuera del shell y
            // tampoco usan `<Page>`. NO vale coger el primer hijo de <body> a
            // secas: en desarrollo Next inyecta ahí nodos propios de tamaño
            // cero —el overlay de errores, el anunciador de ruta— y la medida
            // salía 0px, que era mentira. Se coge el hijo visible de mayor
            // área, que es siempre el envoltorio del contenido real.
            const candidatos = Array.from(document.body.children).filter(
              (el) => {
                if (IGNORAR.has(el.tagName)) return false;
                const r = el.getBoundingClientRect();
                if (r.width <= 0 || r.height <= 0) return false;
                const cs = getComputedStyle(el);
                return cs.display !== "none" && cs.visibility !== "hidden";
              },
            );
            candidatos.sort((a, b) => {
              const ra = a.getBoundingClientRect();
              const rb = b.getBoundingClientRect();
              return rb.width * rb.height - ra.width * ra.height;
            });
            contenedor = candidatos[0] ?? document.body.firstElementChild;
            encontradoPor = candidatos[0]
              ? "hijo visible de mayor área de <body> (ni <Page> ni <main> ni AppShell)"
              : "primer hijo de <body> (no se encontró ningún hijo visible)";
          }

          const contenedorPrincipal = contenedor
            ? {
                encontradoPor,
                descriptor: describir(contenedor),
                anchoPx: Math.round(contenedor.getBoundingClientRect().width),
                maxWidth: getComputedStyle(contenedor).maxWidth,
              }
            : null;

          // ── 2) Elementos por encima del umbral ────────────────────────────
          // Reutiliza el mismo IGNORAR de arriba: html/body/head y los nodos
          // sin caja son full-width por definición y contarlos solo añadiría el
          // mismo ruido a todas las rutas, sin distinguir una pantalla estirada
          // de otra.
          const anchos: Array<{ descriptor: string; anchoPx: number }> = [];
          const pasados: Array<{ descriptor: string; anchoPx: number }> = [];
          let anchoMaximoPx = 0;
          for (const el of Array.from(document.querySelectorAll("*"))) {
            if (IGNORAR.has(el.tagName)) continue;
            const r = el.getBoundingClientRect();
            if (r.height <= 0) continue;
            if (r.width > anchoMaximoPx) anchoMaximoPx = r.width;
            if (r.width > UMBRAL) {
              anchos.push({
                descriptor: describir(el),
                anchoPx: Math.round(r.width),
              });
            }
            // El tope del contrato. Medio píxel de redondeo del layout no es
            // «más ancho de 1440»: se exige pasarse de verdad.
            if (r.width > TOPE + 0.5) {
              pasados.push({
                descriptor: describir(el),
                anchoPx: Math.round(r.width),
              });
            }
          }
          anchos.sort((a, b) => b.anchoPx - a.anchoPx);
          pasados.sort((a, b) => b.anchoPx - a.anchoPx);

          // ── 3) La línea de texto más larga REALMENTE PINTADA ───────────────
          // No vale contar caracteres del DOM: un párrafo de 400 caracteres que
          // el navegador parte en cuatro líneas de 100 se lee bien. Lo que hace
          // daño es la línea VISUAL larga. Así que se mide carácter a carácter
          // con un Range y se agrupan por su coordenada `top`: cada grupo es una
          // caja de línea real, y su tamaño es la longitud de esa línea.
          const TOPE_CARACTERES = 40_000; // techo de coste: ~40k rects por ruta
          let procesados = 0;
          let truncado = false;
          let mejor = { caracteres: 0, anchoPx: 0, muestra: "" };

          const paseador = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
          );
          const rango = document.createRange();

          while (paseador.nextNode()) {
            if (procesados >= TOPE_CARACTERES) {
              truncado = true;
              break;
            }
            const nodo = paseador.currentNode as Text;
            const texto = nodo.nodeValue ?? "";
            if (!texto.trim()) continue;

            const padre = nodo.parentElement;
            if (!padre) continue;
            if (
              padre.tagName === "SCRIPT" ||
              padre.tagName === "STYLE" ||
              padre.tagName === "NOSCRIPT" ||
              padre.tagName === "TEMPLATE"
            ) {
              continue;
            }
            const cs = getComputedStyle(padre);
            if (
              cs.display === "none" ||
              cs.visibility === "hidden" ||
              cs.opacity === "0"
            ) {
              continue;
            }

            const lineas = new Map<
              number,
              {
                chars: number;
                ini: number;
                fin: number;
                izq: number;
                der: number;
              }
            >();

            for (let i = 0; i < texto.length; i++) {
              rango.setStart(nodo, i);
              rango.setEnd(nodo, i + 1);
              const r = rango.getBoundingClientRect();
              if (r.width === 0 && r.height === 0) continue;
              const clave = Math.round(r.top);
              const acc = lineas.get(clave);
              if (acc) {
                acc.chars += 1;
                acc.fin = i;
                acc.izq = Math.min(acc.izq, r.left);
                acc.der = Math.max(acc.der, r.right);
              } else {
                lineas.set(clave, {
                  chars: 1,
                  ini: i,
                  fin: i,
                  izq: r.left,
                  der: r.right,
                });
              }
            }
            procesados += texto.length;

            for (const acc of Array.from(lineas.values())) {
              if (acc.chars > mejor.caracteres) {
                mejor = {
                  caracteres: acc.chars,
                  anchoPx: Math.round(acc.der - acc.izq),
                  muestra: texto
                    .slice(acc.ini, acc.fin + 1)
                    .trim()
                    .slice(0, 160),
                };
              }
            }
          }

          // ── 4) Barra de pestañas inferior ─────────────────────────────────
          // "Visible" y "anclada abajo" son dos preguntas distintas y las dos
          // importan: una barra que existe pero ha quedado fuera de vista no es
          // el problema; una barra táctil clavada al borde inferior de un
          // monitor de 1440 sí lo es.
          let barraPestanasInferior = {
            existe: false,
            visible: false,
            ancladaAbajo: false,
            position: "",
            altoPx: 0,
            anchoPx: 0,
          };
          if (barra) {
            const r = barra.getBoundingClientRect();
            const csb = getComputedStyle(barra);
            barraPestanasInferior = {
              existe: true,
              visible:
                r.height > 0 &&
                r.width > 0 &&
                csb.display !== "none" &&
                csb.visibility !== "hidden" &&
                csb.opacity !== "0" &&
                r.top < vh &&
                r.bottom > 0,
              ancladaAbajo: Math.abs(r.bottom - vh) <= 2,
              position: csb.position,
              altoPx: Math.round(r.height),
              anchoPx: Math.round(r.width),
            };
          }

          // ── 5) Barra lateral de escritorio ────────────────────────────────
          // Se localiza por su `aria-label` (desktop-sidebar.tsx) y, si no, por
          // el hueco que el shell le reserva (`.sidebarSlot`). Lo que se mide
          // es el HUECO, porque es él quien se apaga con `display:none` por
          // debajo de 1024px.
          const ES_CLASE_SLOT = /^shell-module__[A-Za-z0-9_-]+__sidebarSlot$/;
          const slot =
            Array.from(document.querySelectorAll('[class*="sidebarSlot"]')).find(
              (el) => clasesDe(el).some((c) => ES_CLASE_SLOT.test(c)),
            ) ??
            document.querySelector('nav[aria-label="Navegación lateral"]')
              ?.parentElement ??
            null;
          let barraLateral = {
            existe: false,
            visible: false,
            anchoPx: 0,
            display: "",
          };
          if (slot) {
            const r = slot.getBoundingClientRect();
            const css = getComputedStyle(slot);
            barraLateral = {
              existe: true,
              visible:
                r.width > 0 &&
                r.height > 0 &&
                css.display !== "none" &&
                css.visibility !== "hidden",
              anchoPx: Math.round(r.width),
              display: css.display,
            };
          }

          return {
            contenedorPrincipal,
            elementosPorEncimaDelTope: {
              topePx: TOPE,
              hay: pasados.length > 0,
              cuantos: pasados.length,
              muestra: pasados.slice(0, 12),
            },
            barraLateral,
            elementosMasAnchosDelUmbral: {
              umbralPx: UMBRAL,
              hay: anchos.length > 0,
              cuantos: anchos.length,
              anchoMaximoPx: Math.round(anchoMaximoPx),
              muestra: anchos.slice(0, 12),
            },
            lineaDeTextoMasLarga: { ...mejor, truncado },
            barraPestanasInferior,
            desbordeHorizontal: document.documentElement.scrollWidth > vw + 1,
            anchoDocumentoPx: document.documentElement.scrollWidth,
          };
        }, [UMBRAL_ANCHO_PX, TOPE_CONTRATO_PX] as [number, number])) as MedicionEnPagina;
      } catch (e) {
        estado = "error";
        nota = `medición falló: ${(e as Error).message.split("\n")[0]}`;
        medido = medicionVacia();
      }

      medidas.push({
        ruta,
        estado,
        urlFinal,
        ...(nota ? { nota } : {}),
        ...medido,
      });
    }

    // ── Volcado del informe ─────────────────────────────────────────────────
    const informe = {
      generado: new Date().toISOString(),
      ancho,
      viewport: { ancho: viewport?.width ?? 0, alto: viewport?.height ?? 0 },
      umbralAnchoPx: UMBRAL_ANCHO_PX,
      topeContratoPx: TOPE_CONTRATO_PX,
      proposito: `Medida del ancho '${ancho}' DESPUÉS del rediseño. La foto ANTES vive en anchos-BASE.json (solo 'escritorio').`,
      rutas: medidas,
    };

    const outDir = path.resolve(process.cwd(), "tests", "reports");
    await fs.mkdir(outDir, { recursive: true });
    // 'escritorio' conserva el nombre canónico para poder compararlo cara a
    // cara con anchos-BASE.json, que solo existe a ese ancho.
    const outPath = path.join(
      outDir,
      ancho === "escritorio" ? "anchos.json" : `anchos-${ancho}.json`,
    );
    await fs.writeFile(outPath, JSON.stringify(informe, null, 2), "utf8");

    // ── Resumen por consola ─────────────────────────────────────────────────
    console.log(
      `\n=== MEDIDOR DE DAÑO · ancho '${ancho}' (${viewport?.width}×${viewport?.height}) ===`,
    );
    console.log(
      "    ruta            contenedor  >1440px  línea+larga  pestañas        lateral",
    );
    for (const m of medidas) {
      const cont = m.contenedorPrincipal
        ? `${String(m.contenedorPrincipal.anchoPx).padStart(6)}px`
        : "     n/d";
      const excede = m.elementosPorEncimaDelTope.hay
        ? `SÍ (${m.elementosPorEncimaDelTope.cuantos})`.padEnd(7)
        : "no     ";
      const linea = `${String(m.lineaDeTextoMasLarga.caracteres).padStart(4)} car`;
      const barraTxt = m.barraPestanasInferior.visible
        ? m.barraPestanasInferior.ancladaAbajo
          ? "SÍ, anclada"
          : "sí, sin anclar"
        : m.barraPestanasInferior.existe
          ? "existe, oculta"
          : "no";
      const marca =
        m.estado === "ok" ? " " : m.estado === "redirigida" ? "→" : "✗";
      const lateralTxt = m.barraLateral.visible
        ? `SÍ ${m.barraLateral.anchoPx}px`
        : m.barraLateral.existe
          ? "existe, oculta"
          : "no";
      console.log(
        `  ${marca} ${m.ruta.padEnd(15)} ${cont}  ${excede}  ${linea}  ${barraTxt.padEnd(15)} ${lateralTxt}${m.desbordeHorizontal ? "  ⚠ DESBORDE-H" : ""}${m.nota ? `   (${m.nota})` : ""}`,
      );
    }
    console.log(`\n  Informe: ${outPath}\n`);
  });
});

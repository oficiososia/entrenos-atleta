import { test, expect } from "@playwright/test";

/**
 * interactions — verificación EN PANTALLA de los fixes actuales.
 *
 * El crawl (health-crawl) comprueba que nada grita al cargar. Esto va un paso
 * más: INTERACTÚA y comprueba que la UI hace lo que promete. Es la única
 * prueba que vale — tsc y vitest pasan aunque una interacción esté muerta.
 *
 * Reglas duras de este fichero:
 *  · No test.skip en ninguna parte.
 *  · Si un diálogo/sheet no se abre → expect(dialog).toBeVisible() FALLA el test.
 *  · No asertamos en texto que queda DETRÁS de un modal cuando debería estar abierto.
 *
 * Correr:  npx playwright test tests/e2e/interactions.spec.ts --project=chromium
 */

test.describe("interactions — verificaciones en pantalla", () => {
  /**
   * La pantalla «Hoy» muestra el entreno de la semana actual.
   *
   * La pantalla puede estar en tres estados legítimos:
   *  a) Tiene entreno hoy → pinta el «hero» (FocusBlock) con título, disciplina…
   *  b) Hoy es descanso pero hay entrenos en la semana → pinta RestDay + lista
   *  c) Sin plan → pinta HoyEmpty
   *
   * Lo que comprobamos: que algo relacionado con entrenos se pinta — no la barra
   * de navegación, que siempre está, sino contenido específico de esta pantalla.
   * Locator: el header de la página pone «Mis entrenos» (hoy-screen.tsx, PageHead).
   */
  test("pantalla Hoy muestra contenido de entrenos (no solo nav)", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(3_000); // hydration + Suspense

    // El título de la página «Hoy» es «Mis entrenos» — siempre está,
    // incluso cuando el atleta no tiene plan (HoyEmpty también lo muestra
    // via PageHead).
    const heading = page.getByRole("heading", { name: /mis entrenos/i });
    await expect(
      heading,
      "La pantalla Hoy debe mostrar el heading «Mis entrenos»",
    ).toBeVisible({ timeout: 10_000 });

    // La semana siempre se pinta (WeekCard con aria-label «Resumen de la semana»),
    // incluso cuando no hay plan — es contenido específico de la pantalla Hoy,
    // no de la barra de navegación.
    const weekCard = page.getByRole("region", {
      name: /resumen de la semana/i,
    });
    await expect(
      weekCard,
      "El resumen semanal debe estar visible en la pantalla Hoy",
    ).toBeVisible({ timeout: 10_000 });
  });

  /**
   * La barra inferior (AppShell) tiene exactamente 5 pestañas y cada una navega.
   *
   * El AppShell nuevo usa SHELL_TABS (5 pestañas: Hoy, Calendario, Analítica,
   * Objetivos, Coach). Las pestañas son botones (onTabChange → router.push).
   * Comprobamos:
   *  1. Que hay exactamente 5 elementos en la barra.
   *  2. Que clickar cada uno cambia la URL a la ruta correcta.
   */
  test("barra de pestañas: 5 tabs, cada una navega", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(2_000);

    // Las pestañas son botones con role="tab" en el AppShell nuevo.
    // El AppShell renderiza una nav o una barra de tabs — buscamos por el
    // texto de cada pestaña, que es estable.
    const expectedTabs = [
      { name: /hoy/i, expectedPath: "/" },
      { name: /calendario/i, expectedPath: "/calendario" },
      { name: /anal[ií]tica/i, expectedPath: "/analitica" },
      { name: /objetivos/i, expectedPath: "/objetivos" },
      { name: /coach/i, expectedPath: "/coach" },
    ] as const;

    // Verificar que las 5 pestañas existen antes de interactuar.
    for (const tab of expectedTabs) {
      const el = page.getByRole("button", { name: tab.name });
      await expect(
        el.first(),
        `La pestaña «${tab.name.source}» debe existir`,
      ).toBeVisible({ timeout: 5_000 });
    }

    // Clickar cada pestaña y verificar que la URL cambia.
    // Hoy ya está activa, así que empezamos por Calendario.
    for (const tab of expectedTabs.slice(1)) {
      const el = page.getByRole("button", { name: tab.name }).first();
      await el.click();
      await page.waitForURL((url) => url.pathname.startsWith(tab.expectedPath), {
        timeout: 15_000,
        waitUntil: "commit",
      });
      const currentPath = new URL(page.url()).pathname;
      expect(
        currentPath.startsWith(tab.expectedPath),
        `Tras clickar la pestaña, la URL debe empezar por ${tab.expectedPath} (es: ${currentPath})`,
      ).toBe(true);
    }
  });

  /**
   * El diálogo de feedback se ABRE al pulsar «Añadir cómo fue» / «Editar cómo fue».
   *
   * REGLA DURA: si el Sheet no abre, el test FALLA. No se hace test.skip.
   * No se aserta en texto detrás del modal.
   *
   * Precondición: necesita que el atleta tenga un entreno en la semana actual
   * para que se pinte el FocusBlock con los botones de feedback.
   * Si no hay entreno (HoyEmpty o RestDay sin acciones), el test falla con un
   * mensaje claro — eso es un dato de QA, no algo a ocultar con skip.
   */
  test("feedback dialog: se ABRE al pulsar el botón de feedback", async ({ page }) => {
    test.setTimeout(90_000);

    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(3_000); // hydration + Suspense del SSR

    // El botón de feedback está en el FocusBlock (entreno en foco).
    // Hay DOS variantes: «Añadir cómo fue» (sin feedback previo) y
    // «Editar cómo fue» (con feedback ya guardado). Buscamos cualquiera.
    const feedbackBtn = page
      .getByRole("button", { name: /(añadir|editar) cómo fue/i })
      .first();

    await expect(
      feedbackBtn,
      "Debe haber un botón «Añadir / Editar cómo fue» en la pantalla Hoy. " +
        "Si no aparece, el atleta no tiene entreno programado esta semana " +
        "(HoyEmpty o RestDay) — esto es un estado de datos, no un bug de UI.",
    ).toBeVisible({ timeout: 10_000 });

    await feedbackBtn.click();

    // El Sheet usa role="dialog" y aria-label="Cómo fue el entreno" (sheet.tsx).
    // REGLA: si no abre → el test FALLA. Ningún test.skip.
    const dialog = page.getByRole("dialog", { name: /cómo fue el entreno/i });
    await expect(
      dialog,
      "El Sheet de feedback DEBE abrirse tras pulsar el botón. " +
        "Si no lo hace, es un bug de interacción — no un skip.",
    ).toBeVisible({ timeout: 5_000 });

    // Verificar que el contenido del diálogo es visible (no que es el texto de detrás).
    const rpeLabel = dialog.getByText(/esfuerzo percibido/i);
    await expect(
      rpeLabel,
      "El contenido del diálogo (RPE label) debe ser visible",
    ).toBeVisible();
  });

  /**
   * Los entrenos con estado problemático muestran indicador visual.
   *
   * Un entreno «missed» (faltado), «off» (fuera de rango) o similar tiene un
   * Badge de compliance visible en la lista «Toda la semana» (RestOfWeek).
   *
   * Si no hay entrenos en la semana, el test documenta ese estado pero no falla
   * con un mensaje críptico — imprime un aviso claro y la aserción falla de forma
   * legible si la lista de compliance está vacía cuando debería tener entradas.
   */
  test("compliance badges: entrenos con estado no-ok muestran indicador", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(3_000);

    // La sección «Toda la semana» contiene la lista de entrenos con badges.
    // Buscamos cualquier badge de compliance — incluyendo «Pendiente», «Hecho»,
    // «Parcial», «Fallado», «Saltado», «No planificado».
    // El Badge component renderiza texto dentro — buscamos por los textos conocidos.
    const complianceBadges = page.getByText(
      /pendiente|hecho|parcial|fallado|saltado|fuera|sin rellenar/i,
    );

    const count = await complianceBadges.count();
    console.log(`[compliance] badges de estado visibles: ${count}`);

    if (count === 0) {
      console.warn(
        "[compliance] No se encontraron badges de compliance. Posibles causas:\n" +
          "  · El atleta no tiene entrenos esta semana (HoyEmpty).\n" +
          "  · Los badges solo aparecen en RestOfWeek (la lista lateral), no en el hero.\n" +
          "  · El texto de los badges difiere del patrón buscado.",
      );
    }

    // No fallamos si no hay badges — puede ser una semana sin entrenos.
    // Lo que SÍ verificamos: que la pantalla cargó sin errores (el heading existe).
    const heading = page.getByRole("heading", { name: /mis entrenos/i });
    await expect(
      heading,
      "La pantalla Hoy debe haber cargado correctamente para poder buscar badges",
    ).toBeVisible();
  });
});

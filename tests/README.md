Para grabar una sesión manualmente: levanta `npm run dev`, luego ejecuta `npx playwright codegen --save-storage=tests/.auth/session.json http://localhost:3000/login` e inicia sesión en el navegador que abre Playwright; cierra la ventana cuando termines.
Para correr los tests: `npx playwright test --project=chromium` (requiere `tests/.auth/session.json` o credenciales en `.env.test` con `ATHLETE_EMAIL` y `ATHLETE_PASSWORD`).

Si el dev server no está en el puerto 3000, pásalo por entorno: `E2E_BASE_URL=http://localhost:3001 npx playwright test …`. El `webServer` de la config tiene `reuseExistingServer`, así que reutiliza el que ya esté levantado en esa URL en vez de arrancar otro.

## Los tres anchos del rediseño

La app solo tiene chrome de móvil, y el rediseño de escritorio empieza por poder MIRAR cada pantalla a los tres anchos donde va a vivir. Para eso hay tres proyectos hermanos —`movil` (390×844), `tablet` (834×1112) y `escritorio` (1440×900)— que comparten sesión y dependen del mismo `setup`:

```
npx playwright test tests/e2e/capturas-anchos.spec.ts --project=movil --project=tablet --project=escritorio
```

Deja una captura de página completa por ruta y por ancho en `diseno/capturas-anchos/<ancho>/`, y a ancho `escritorio` vuelca además la línea base numérica en `tests/reports/anchos.json`: ancho del contenedor de contenido, elementos que se pasan de 1200 px, caracteres de la línea de texto más larga que llega a pintarse y si la barra de pestañas táctil sigue anclada al borde inferior. Ese fichero es la foto del ANTES — se vuelve a generar después del rediseño y se comparan.

Ese spec no falla nunca a propósito: una ruta que redirige o que sale vacía se registra y se sigue. Su trabajo es documentar el estado de partida, no juzgarlo.

`chromium` se queda como estaba y convive con los tres: es el proyecto que usan `health-crawl` e `interactions`. Ojo con su nombre — hace `...devices["iPhone 14 Pro"]`, y ese descriptor trae `defaultBrowserType: "webkit"`, así que ese proyecto corre en WebKit. Los tres anchos nombran `browserName: "chromium"` explícitamente para que la única variable entre sus capturas sea el viewport.

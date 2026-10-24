## La cuenta: el ATLETA DE PRUEBA

**Para verificar en pantalla como atleta, y para escribir como él, usad `tests/.auth/atleta-prueba.json`.** Es la cuenta por defecto del arnés (`tests/helpers/cuenta.ts`): Carla, atleta `is_test` de la cuenta de entrenador de prueba, con una tendinopatía en vuelta («Tu lesión» en el inicio). Todo lo que escribáis con ella —feedback y dolor de una sesión, «¿esta mañana, como siempre?», mensajes al entrenador, integraciones, ajustes— es de la cuenta de prueba: no lo ve el entrenador real ni ningún atleta real.

- La crea, en **entrenos-online**, `npm run entrenador:prueba -- --apply` (`scripts/crear-entrenador-de-prueba.ts`): usuario ya confirmado, enlazado a su ficha, y sus credenciales en el `.env.local` de ESTE repo (`E2E_TEST_ATHLETE_EMAIL` / `E2E_TEST_ATHLETE_PASSWORD`; la segunda atleta, Ana, en `E2E_TEST_ATHLETE_2_*`). Si os hace falta rehacer lo escrito: `npm run entrenador:prueba -- --clean --apply` allí.
- Grabar (o renovar) su sesión, con el servidor en marcha: `npx playwright test --project=setup`. Si `atleta-prueba.json` caducó, el setup entra con esas credenciales por `/login`.
- **La puerta de instalar** de la PWA solo sale en producción (`npm run build && npm start`, o contra el despliegue): el setup y el teardown dejan en el storage la marca de «Seguir en el navegador» (`pwa:en-navegador` en el `localStorage` del origen de `E2E_BASE_URL`), así que no tapa la app. Si cambiáis de origen, volved a pasar el setup.
- `tests/.auth/` entero está en `.gitignore`: los ficheros llevan tokens.
- `tests/.auth/session.json` es la sesión histórica (el atleta demo del entrenador REAL): solo con `E2E_CUENTA=real`, y no para escribir.

Para correr los tests: `npx playwright test --project=chromium`.

Si el dev server no está en el puerto 3000, pásalo por entorno: `E2E_BASE_URL=http://localhost:3001 npx playwright test …`. El `webServer` de la config tiene `reuseExistingServer`, así que reutiliza el que ya esté levantado en esa URL en vez de arrancar otro.

## Los tres anchos del rediseño

La app solo tiene chrome de móvil, y el rediseño de escritorio empieza por poder MIRAR cada pantalla a los tres anchos donde va a vivir. Para eso hay tres proyectos hermanos —`movil` (390×844), `tablet` (834×1112) y `escritorio` (1440×900)— que comparten sesión y dependen del mismo `setup`:

```
npx playwright test tests/e2e/capturas-anchos.spec.ts --project=movil --project=tablet --project=escritorio
```

Deja una captura de página completa por ruta y por ancho en `diseno/capturas-anchos/<ancho>/`, y a ancho `escritorio` vuelca además la línea base numérica en `tests/reports/anchos.json`: ancho del contenedor de contenido, elementos que se pasan de 1200 px, caracteres de la línea de texto más larga que llega a pintarse y si la barra de pestañas táctil sigue anclada al borde inferior. Ese fichero es la foto del ANTES — se vuelve a generar después del rediseño y se comparan.

Ese spec no falla nunca a propósito: una ruta que redirige o que sale vacía se registra y se sigue. Su trabajo es documentar el estado de partida, no juzgarlo.

`chromium` se queda como estaba y convive con los tres: es el proyecto que usan `health-crawl` e `interactions`. Ojo con su nombre — hace `...devices["iPhone 14 Pro"]`, y ese descriptor trae `defaultBrowserType: "webkit"`, así que ese proyecto corre en WebKit. Los tres anchos nombran `browserName: "chromium"` explícitamente para que la única variable entre sus capturas sea el viewport.

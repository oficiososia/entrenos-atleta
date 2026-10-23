# entrenos-atleta

La app del **atleta**. Es la parte que abre en el móvil quien entrena con un
entrenador que usa `entrenos-online`. Aquí el atleta:

- ve lo que le toca hoy y esta semana,
- marca cada entreno como hecho, con su sensación y su RPE,
- habla con su entrenador,
- conecta Strava e intervals.icu,
- mira su carga (PMC) y sus zonas,
- y encuentra dónde entrenar: instalaciones y tramos cerca.

Es una PWA hecha con Next.js 16.2, React 19, Supabase y Tailwind 4. El service
worker está en `lib/pwa/service-worker.ts` (servido en `/sw.js` con la versión dentro). La suscripción a notificaciones push ya existe,
pero todavía no hay nada que envíe notificaciones.

> Esta versión de Next trae cambios respecto a lo habitual. Antes de tocar
> convenciones, lee la guía que corresponda en `node_modules/next/dist/docs/`
> (ver `AGENTS.md`).

## Relación con `entrenos-online` y la base de datos compartida

Son **dos repos y dos despliegues sobre la MISMA base de Supabase**:

- `entrenos-online` es la app del entrenador. Planifica, asigna entrenos y es
  dueña de casi todo el esquema: planes, catálogo, asignaciones, mensajes,
  intervals.icu…
- `entrenos-atleta`, este repo, lee lo que asigna el entrenador y escribe lo
  que es del atleta. Sus migraciones (`supabase/migrations/`) crean lo que solo
  usa él: `strava_activities` y sus detalles, `athlete_physiology`,
  `push_subscriptions` y las RPC `strava_*` y `athlete_*`.

Hay que tener presente lo siguiente:

- Parte del DDL del que depende esta app vive **solo** en `entrenos-online`:
  la mensajería, las RPC `icu_*`, `intervals_activities`,
  `trainingpeaks_activities`… Antes de cambiar una tabla o una RPC, mira si la
  usa el otro repo.
- **Las actividades no se leen de una tabla**: una actividad es una sesión
  hecha que puede llegar por Strava, por intervals.icu, por TrainingPeaks o por
  varias a la vez. Todo lo que lee «lo hecho» pasa por `lib/actividades/`
  (ESPEJO de entrenos-online), que detecta la misma sesión y la funde campo a
  campo. Las de TrainingPeaks traen el día y no la hora (`sin_hora`): ninguna
  pantalla pinta una hora para ellas, ni las empareja con el plan.
  Diseño: `entrenos-online/docs/specs/actividades-multifuente/diseno.md`.
- Hay código copiado entre los dos repos, y un arreglo en un repo **no llega
  solo** al otro (el CTL del atleta salió a la mitad un mes por eso). No se
  comparte por paquete a propósito: son dos despliegues independientes.
  Cada fichero copiado lleva en su primera línea de dónde viene y cómo:

  ```ts
  // ESPEJO de entrenos-online/<ruta> — idéntico. Un arreglo aquí debe llevarse allí (y al revés).
  // ESPEJO de entrenos-online/<ruta> — adaptado: <por qué>. Un arreglo aquí …
  ```

  `npm run espejo:check` lo comprueba si tienes los dos repos uno al lado del
  otro (`../entrenos-online`, o `-- --hermano <ruta>`): compara los marcados
  «idéntico» con su original ignorando formato (comillas, `;`, comentarios,
  coma final) y las rutas de import que se llaman distinto
  (`lib/intervals-icu/` ↔ `lib/intervals/`), y lista las funciones exportadas
  con el mismo nombre que difieren. Sale con 1 si un «idéntico» ha divergido.
  Sin el repo hermano (CI, Vercel) avisa y sale con 0. Los «adaptado» no se
  comparan enteros: su diferencia es a propósito y la cabecera dice cuál.
  `components/ui/*` NO es copia: comparte nombres con el del entrenador, pero
  allí es shadcn y aquí es propio.
- `lib/database.types.ts` se genera; se regenera contra la base compartida.

## Arrancarla en local

```bash
npm install
cp .env.example .env.local   # y rellénalo
npm run dev                  # http://localhost:3000
```

Si la app del entrenador ya ocupa el puerto 3000, arranca esta en otro puerto
(`npm run dev -- -p 3001`). Ajusta también `NEXT_PUBLIC_APP_URL`, para que los
callbacks de OAuth vuelvan a esta app y no a la otra.

Variables que lee el código:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_WEBHOOK_VERIFY_TOKEN`,
  `STRAVA_WEBHOOK_DB_SECRET`
- `INTERVALS_ICU_CLIENT_ID`, `INTERVALS_ICU_CLIENT_SECRET`

Los secretos no llevan `NEXT_PUBLIC_`.

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción (`next build`) |
| `npm run start` | Sirve el build |
| `npm run lint` | ESLint |
| `npm test` | Tests unitarios con Vitest, una sola pasada |
| `npm run test:watch` | Vitest en modo vigilancia |
| `npm run espejo:check` | Compara las copias marcadas `ESPEJO` con `../entrenos-online` (ver arriba) |

Para comprobar los tipos: `npx tsc --noEmit -p .`. Los tests de extremo a
extremo usan Playwright y necesitan una sesión iniciada; ver `tests/README.md`.

## Despliegue

Se despliega en Vercel, en **entrenos-atleta.vercel.app**. Cada push a `main`
se despliega solo. No hay `vercel.json` ni crons.

## Estructura

```
app/
  (app)/          pantallas con sesión: Hoy (page.tsx), calendario, mi-semana,
                  objetivos, coach, strava, analitica, zonas, perfil, ajustes,
                  instalaciones, tramos
  (auth)/         login y registro
  api/            rutas de Strava (OAuth, sync, webhook) y de intervals.icu
  privacidad/     política de privacidad
components/       una carpeta por dominio (hoy/, calendario/, coach-chat/,
                  strava/, rutas/, intervals-icu/…), más ui/ (primitivas) y
                  layout/ (el shell)
lib/
  athlete/        consultas y lógica del atleta: agenda, objetivos, zonas, FC
  strava/         integración con Strava: OAuth, webhook, métricas, TSS, PMC
  intervals-icu/  conexión con intervals.icu, el puente al reloj
  meteo/          previsión y ajuste por calor (WBGT)
  rutas/          tramos y bucles sobre OpenStreetMap
  instalaciones/  piscinas y pistas cerca del atleta
  push/           suscripciones a notificaciones
  workouts/       modelo de entreno estructurado (compartido con el entrenador)
  supabase/       clientes de Supabase (navegador, servidor, webhook)
supabase/migrations/  el DDL propio de esta app (ver arriba)
scripts/          precalcular-tramos.ts: genera los tramos de cada zona, offline
tests/            Playwright (e2e); los unitarios van junto a su código (*.test.ts)
diseno/           referencia de diseño (AtletaAppFull.dc.html) y capturas
docs/specs/       especificaciones y notas de obras anteriores
proxy.ts          refresca la sesión de Supabase en cada petición
```

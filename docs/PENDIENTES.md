# Pendientes de la app del atleta (Nexo)

Lo que está decidido pero sin hacer, o hecho a medias a propósito. Cada punto
dice dónde está el código y qué falta. Se actualiza al cerrar cada cosa.

## «Preparar carrera» con Claude (28-nov)

- **`ANTHROPIC_API_KEY` en el proyecto de Vercel del atleta y en el del
  entrenador** (la D-7). La prosa del informe y el chat de la carrera van con
  Claude por el SDK oficial (`lib/ai/claude.ts`, modelo en `lib/ai/modelos.ts`,
  `CLAUDE_DE_PREPARAR_CARRERA`). Sin ella, el informe sale por reglas y el chat
  dice «aún no disponible». Antes de producción, lo legal de
  `entrenos-online/docs/legal/preparar-carrera/CHECKLIST.md` (DU-14, J-09).

## Toda la IA de Nexo con Claude (14-dic)

- **Nexo ya no usa OpenAI**: el buscador libre de «Dónde entrenar» pasó de
  GPT-6 Luna a Claude Sonnet 5.5 (`lib/ai/modelos.ts`, AI SDK con
  `@ai-sdk/anthropic` y `lib/ai/ajustes-de-claude.ts`). Necesita la MISMA
  `ANTHROPIC_API_KEY` del punto de arriba; sin ella, lo que las reglas no
  entienden responde «no lo he entendido». `OPENAI_API_KEY` sobra en el
  proyecto de Vercel del atleta (quitarla cuando esto llegue a producción).
  Tras desplegar, probar una frase sin números («ocho de tres minutos en
  subida») y mirar la latencia contra el tope de 15 s: Sonnet NO se ha medido
  en esta tarea (Luna daba 2,9 s de mediana).
- **Lo legal (14-dic, rama `legal-claude`)**: la política (`app/privacidad/page.tsx`,
  puntos 5 y 6, versión `privacidad-2026-12-14.1`) ya dice que el copiloto, los
  borradores y el buscador van con Claude y que OpenAI solo hace el dictado y la
  búsqueda en la metodología del entrenador. El consentimiento `ia_salud` NO cambia
  (nombra a los dos y sigue siendo verdad). **Decide el dueño** si se avisa en la
  app subiendo `VERSIONES.terminos` (vuelve a pedir los términos al entrar):
  `entrenos-online/docs/legal/cambio-encargado-ia-2026-12.md`.

## Tutorial: encendido el 26-oct como recorrido

Recorre Hoy, Calendario, Analítica, Coach, Perfil y Ajustes sobre las
pantallas de verdad (`components/bienvenida/recorrido.ts`). **Al programar una
pantalla nueva, añadir su paso ahí** y su `data-tour` en el elemento; el test
`recorrido.test.ts` falla si un ancla desaparece. Subir `CLAVE_TUTORIAL_VISTO`
(hoy `:v2`) vuelve a enseñarlo a todos cuando cambie mucho.

## «Dónde entrenar»: hecho el 26-oct, y lo que queda

`/donde-entrenar` une Tramos e Instalaciones («Al aire libre» / «Interior»),
con buscador libre y tramos en cualquier zona de España, calculados la primera
vez que se piden (tabla `tramos_zonas`, `lib/rutas/osm/zonas-queries.ts`).
Se entra desde Perfil y desde el aviso de Hoy; `/tramos` e `/instalaciones`
redirigen. Lo que queda:

- **Aviso push cuando una zona está lista:** depende del ENVÍO de push, que no
  existe aún (`docs/specs/app-atleta/m5-push/`). Hoy la pantalla espera en vivo
  (~1 min) y, si el atleta se va, al volver la zona ya está.
- **Overpass es la pieza frágil:** el 26-oct por la tarde la oficial
  (`overpass-api.de`) daba 502 y «Interior» se cayó en producción. Desde
  entonces las dos pantallas usan un solo cliente (`lib/overpass.ts`) con
  `overpass.openstreetmap.fr` primero (2-3 s, datos de agosto). Si también
  falla a menudo, toca autoalojar Overpass o precalcular España desde el
  extracto de Geofabrik.
- Sin precalentar «donde empiezan sus actividades»: `intervals_activities` no
  guarda la ubicación de salida, y guardarla sería un cambio de privacidad.

## El nombre: «Nexo» (26-oct)

Cambiado en todo lo que ve el atleta (título, nombre al instalarla, barra
lateral, acceso, alta, avisos, sin conexión). **Sin cambiar a propósito:** la
política de privacidad y los términos, que llaman «Entrenos» a la plataforma
entera (las dos apps); es decisión del dueño. Antes de publicar en tiendas,
mirar el registro de marca: «Nexo» (nexo.com) es una marca grande de otro
sector.

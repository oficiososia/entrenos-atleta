# Pendientes de la app del atleta

Lo que está decidido pero sin hacer, o hecho a medias a propósito. Cada punto
dice dónde está el código y qué falta. Se actualiza al cerrar cada cosa.

## Tutorial que recorre la app (APAGADO hasta terminarlo)

- **Qué hay:** una bienvenida de cuatro pantallas (`components/bienvenida/`),
  con la marca de «ya visto» en `localStorage` y la fila «Ver el tutorial» en
  Ajustes. Funciona, pero está **apagada** con `TUTORIAL_ACTIVO = false`
  (`components/bienvenida/tutorial-estado.ts`): ni sale al entrar ni se ve la
  fila, y los avisos de «Hoy» no la esperan.
- **Qué se quiere (dueño, 25-oct):** un tutorial que **navegue por todas las
  pantallas** (Hoy, Calendario, Analítica, Coach, Perfil y lo que cuelga de
  él), señalando en cada una lo que hay, y que **se vaya ampliando conforme se
  programa** cada parte nueva.
- **Para encenderlo:** rehacerlo como recorrido guiado sobre las pantallas
  reales, subir la clave `CLAVE_TUTORIAL_VISTO` a `:v2` (para que lo vean
  también quienes vieron el borrador) y poner `TUTORIAL_ACTIVO = true`.

## «Dónde entrenar»: hecho el 26-oct, y lo que queda

`/donde-entrenar` une Tramos e Instalaciones («Al aire libre» / «Interior»),
con buscador libre y tramos en cualquier zona de España, calculados la primera
vez que se piden (tabla `tramos_zonas`, `lib/rutas/osm/zonas-queries.ts`).
Se entra desde Perfil y desde el aviso de Hoy; `/tramos` e `/instalaciones`
redirigen. Lo que queda:

- **IA del buscador en producción:** GPT-6 Luna por OpenAI (`lib/ai/modelos.ts`),
  con la misma `OPENAI_API_KEY` que la app del entrenador. Tiene que estar
  también en el proyecto de Vercel del atleta; sin ella, lo que las reglas no
  entienden se dice «no lo he entendido» (no rompe nada).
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

## Rediseño: retoques propuestos sin aplicar

- Quitar la sombra que conserva la hoja inferior (`components/ui/sheet.module.css`),
  coherente con «sin sombras».
- Al cerrar un aviso emergente de «Hoy» que salió solo, el foco vuelve al
  principio de la página: llevarlo a un sitio con sentido.
- Nombre comercial de la app: pendiente de elegir (hoy «Entrenos» en el login,
  el manifiesto y los avisos).

## A comprobar

- Curva de potencia (MMP) con .FIT de «grabación inteligente»: el ritmo tenía
  el fallo de contar cada muestra como 1 s (arreglado el 25-oct en
  `lib/actividades/mejores-marcas.ts`); `mmpDeVatios` podría tener el mismo.

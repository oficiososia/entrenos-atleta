# «Mis rutas»: estado (20-dic-2026)

Inventario hecho antes de cerrarla. Diseño de origen en `entrenos-online/docs/specs/mis-rutas/`
(`DISENO.md` fase 1, `FASE2-MAPA-3D.md`, `MIS-SEGMENTOS.md`, `RELEVO.md` del 27-nov).

## De dónde salen los datos

- **Salidas con GPS**: `actividad_trazas` (traza resumida: polilínea + tiempo, distancia, altitud y acumulados de
  potencia, pulso y cadencia por vértice), escrita al traer el detalle de **intervals.icu**
  (`lib/intervals-icu/detalle.ts`) y, para lo reimportado, de los .FIT de **TrainingPeaks** (`tp-…`). Lo que no tiene
  traza resumida se dibuja con la línea de `trainingpeaks_detalle.detalle->>'traza'` (sin tiempos). Strava no: se
  retiró el 24-oct por la licencia.
- **Rutas guardadas**: `athlete_routes` (GPX leído en el navegador o pueblos de paso trazados con BRouter).
- **Segmentos**: `segmentos` y `segmento_pasos`; los pasos se miden al llegar cada actividad y al crear el segmento.
- **Motor de rutas**: BRouter público (brouter.de), en el servidor (`lib/rutas/brouter-consulta.ts`), sin clave, con
  una semana de caché. Lo usan los pueblos de paso, los bucles y los puertos de «Dónde entrenar».

Base (Nexo, solo lectura, 20-dic): 251 trazas de 4 atletas, 0 de TrainingPeaks, **0 rutas guardadas, 0 segmentos,
0 pasos**. Nadie lo ha usado aún con datos propios: por eso parece a medias aunque casi todo está construido.

## Qué funcionaba ya

| Pestaña | Funciona |
|---|---|
| **Rutas** (`/rutas`) | Lista con renombrar y borrar; añadir por GPX o pueblos; detalle con el tiempo por el camino a la hora a la que pasa, sentido, mejor hora de salida y flechas de viento; comparar 2-4 rutas; crear un segmento desde una ruta |
| **Mapa** (`/rutas/mapa`) | Todas las salidas como mapa de calor por deporte, chips Bici/Carrera/Otros y 3 meses/12 meses/Todo, rutas guardadas encima (tocar una abre su detalle), botón 3D (relieve Mapterhorn + inclinación) |
| **Segmentos** (`/rutas/segmentos`) | Lista; crear desde una actividad o una ruta; subidas propuestas; ficha con mapa (3D), perfil, mejor/último, tendencia y tabla de pasos; renombrar, ancho, buscar otra vez, el de vuelta, archivar, borrar; los del entrenador |

## Qué estaba a medias o faltaba

| Qué | Dónde estaba dicho | Estado al empezar |
|---|---|---|
| Capa de segmentos en el mapa (tocar uno abre su ficha) | `MIS-SEGMENTOS.md` §5.1 | No hecho |
| Tocar una salida en el mapa → su actividad | `FASE2-MAPA-3D.md` §9.3 «No hecho» | No hecho |
| Comparar dos pasos de un segmento (dónde se gana y se pierde) | encargo del 20-dic | Solo la columna Δ contra el mejor |
| Exportar una ruta a GPX (para el reloj) | encargo del 20-dic | No había ninguna exportación |
| Crear un recorrido tocando puntos en el mapa, o desde un segmento | encargo del 20-dic; `OrigenDeSegmento` ya preveía `dibujado` | No hecho |
| «Sobrevolar» una ruta en 3D | `FASE2-MAPA-3D.md` F3 | No hecho (extra; sigue sin hacer) |
| Filtro por año en el mapa | `FASE2-MAPA-3D.md` §9.3 | Se quedó en tres periodos (decisión de entonces; sigue así) |

## Lo hecho el 20-dic (rama `feat/mis-rutas-completa`)

| Qué | Dónde |
|---|---|
| **Trazar un recorrido** tocando puntos en el mapa: por carretera en bici (`fastbike-lowtraffic`), por caminos y aceras a pie (`hiking-beta`); se vuelve a trazar sola tras cada toque; deshacer, volver a la salida, ver todo, dónde estoy, borrar; distancia, desnivel y perfil; guardar en Mis rutas y GPX para el reloj | `/rutas/trazar`, `components/rutas/trazar-recorrido.tsx`, `lib/rutas/trazar.ts`, actions `trazarRecorrido` y `guardarRecorrido` |
| Partir de un **segmento** (`?segmento=`) o de una **ruta guardada** (`?ruta=`): su línea debajo y sus puntos de paso ya puestos | botón «Trazar un recorrido» en la ficha del segmento; «Trazar de nuevo» en el detalle de la ruta |
| «En el mapa», tercera forma de añadir una ruta (junto a GPX y Pueblos) | `components/rutas/modos-de-nueva-ruta.tsx` |
| **GPX para el reloj** de cualquier ruta guardada (en el navegador, sin petición) | detalle de la ruta, `components/rutas/descargar-gpx.tsx` |
| **Mapa**: capa de segmentos con su chip; tocar una salida abre su actividad, un segmento su ficha, una ruta su detalle (resaltados) | `components/rutas/mapa-de-mis-entrenos.tsx`, `leerSegmentosDelMapa` |
| **Comparar dos pasos** de un segmento, tramo a tramo, con lo acumulado | `/rutas/segmentos/[id]/comparar`, `lib/segmentos/comparar.ts` |
| BRouter: un reintento sin caché cuando su vigilante corta la ruta | `lib/rutas/brouter-consulta.ts`, `trazarRecorrido` |
| `MapaBase` avisa del toque en el suelo (`alTocarElSuelo`); ESPEJO llevado a entrenos-online | `components/mapa/mapa-base.tsx` en las dos apps |

### Motor de rutas: BRouter (se queda)

Mirados BRouter, OSRM, GraphHopper, Valhalla y OpenRouteService:

- **BRouter**: gratis, sin clave, MIT, perfiles de bici de carretera con poco tráfico y de a pie, altitud en cada punto.
  Ya lo usaban los pueblos de paso, los bucles y los puertos. Su instancia pública corta a veces («watchdog», «retry
  later»): hay un reintento. Para mucho uso, autoalojarlo (8 GB, 8 núcleos dan más de 100.000 rutas al día).
- OSRM: la demo pública es solo para coche y no es para producción.
- GraphHopper y OpenRouteService: piden clave (cupos gratis de 500 y 2.000 al día) y no aportan nada que falte.
- Valhalla (instancia de FOSSGIS): sin clave, buena alternativa si BRouter fallara mucho.

**No hace falta ninguna variable en Vercel.**

Privacidad: a BRouter solo van las coordenadas tocadas y el perfil, desde el servidor (BRouter ve la IP de Vercel, no
la del atleta). «Dónde estoy» solo centra el mapa en el navegador. En la URL no va ninguna coordenada.

### Migración (sin aplicar)

`entrenos-online/supabase/migrations/20261220300000_rutas_trazadas.sql` (rama `feat/rutas-trazadas` de
entrenos-online) y su `REVERTIR_NO_APLICADA_rutas_trazadas.sql`: `origen` admite `trazada` y la columna
`puntos_de_paso`. Lleva `drop constraint`, así que se pega en el editor SQL. **Sin ella también funciona**: la ruta
trazada se guarda como `gpx` y solo se pierde volver a trazarla desde sus puntos exactos (desde su línea, sí).

### Comprobado en pantalla (Playwright, 20-dic)

- Móvil (390 px) y escritorio: tres toques en Logroño trazan por carretera (46–54 km), la línea se ve, el cambio a
  «Carrera · caminos» vuelve a trazar y «GPX para el reloj» descarga un `.gpx`. «Mis rutas», «Nueva ruta», el mapa y
  «Segmentos» cargan.
- Arreglado en el camino: con el dibujo «calles» las líneas quedaban debajo de los puentes del mapa base (se metían
  antes del primer rótulo, que en ese estilo va a media pila). `MapaBase` las mete ahora antes del tramo final de
  rótulos (`primerRotuloFinal`); con el dibujo «claro» no cambia nada.

### Sin verificar

- En un iPhone real (los toques en el mapa, el 3D). Las capturas son de Chromium sin pantalla, con la cuenta de
  prueba (Carla), sin salidas con GPS ni segmentos.
- La comparación de pasos con datos reales: en la base no hay ningún paso aún; probada con trazas inventadas.
- Guardar contra la base: no se ha guardado nada (regla de no escribir en producción). Probado con la base simulada.

## ¿Están cargadas todas las salidas? (20-dic)

**Antes (base Nexo, 20-dic, solo lectura):** 268 actividades de intervals.icu de 4 atletas → **251 trazas**. El
mapa del atleta con más («172 salidas») tiene 176 actividades: las 4 sin traza son rodillo, mundo virtual y
natación, que no tienen recorrido. En los otros tres pasa igual: **toda actividad guardada con GPS tiene su traza.**

| Atleta | Actividades | Con traza | Sin traza (todas sin recorrido) | La más antigua |
|---|---|---|---|---|
| 7a2f… | 176 | 172 | 4 (2 virtuales, 1 rodillo, 1 aguas abiertas) | 27-jul-2026 |
| 7cb8… | 56 | 48 | 8 virtuales | 26-oct-2026 |
| 328f… | 36 | 29 | 7 virtuales | 27-oct-2026 |
| 3169… (prueba) | 3 | 2 | 1 natación | 20-oct-2026 |
| f9c8… | 0 | 0 | — (vinculado desde el 25-may y sin ninguna actividad) | — |

**Lo que falta es lo de ANTES de la primera traída de cada atleta.** La traída de `entrenos-online` mira 7 días
(cron) o 90 (botón «Traer», tope 400) desde hoy; nada pide lo anterior. No es paginación (su API devuelve la
lista entera de la ventana), ni tipos de deporte (se guardan todos y la traza se decide por GPS), ni descargas a
medias (todas tienen detalle). Además, lo que llega a intervals.icu **desde Strava no se guarda nunca** (condiciones
de Strava; `esDeStrava`): esas salidas no saldrán en el mapa, se cuentan aparte.

**Lo que hay en intervals.icu (pasada en seco del 20-dic, solo GET y lecturas, 61 listas, ningún 429):**

| Atleta | Anteriores a su primera traída | Al aire libre | De Strava (no se guardan) |
|---|---|---|---|
| 7a2f… («172 salidas») | **323** (oct-2025 → 26-jul-2026) | **303** | 0 |
| 7cb8… | 50 | — | **50** |
| 328f… | 0 | 0 | 0 |
| f9c8… | 0 (intervals.icu no tiene nada suyo en el último año) | 0 | 0 |

Para traerlas está **`scripts/traer-historico-icu.ts`** en `entrenos-online` (rama `feat/rutas-trazadas`): hacia
atrás por ventanas de 30 días desde la más antigua de cada atleta, en serie, con pausa de 1,5 s y espera en los 429,
reanudable con `--estado`, con deshacer. Solo crea filas nuevas (las que ya hay no se tocan), su detalle, su traza y
su carga (sin recalcular la de las existentes). Lo de Strava sigue sin guardarse. Se lanza desde
`entrenos-online` (donde está `.env.local`):

```
npm run icu:historico -- --estado=historico-seco.json             # en seco: cuenta, no escribe
npm run icu:historico -- --apply --estado=historico.json          # escribe (~20 min); relanzar igual para seguir
npm run icu:historico -- --deshacer=historico.json                # borra solo lo que creó
```

**Después:** sin lanzar (escribe en producción: decide el dueño). Con `--apply`, 7a2f… pasaría de **172 a hasta
475 salidas** en el mapa (las 303 al aire libre que traigan GPS; las que no, se cuentan «sin streams») y el total de
trazas de **251 a hasta 554**. Apuntar aquí la cifra real tras lanzarlo. Prisa: intervals.icu avisó de que dejará de
servir lo que le llega de Garmin (ver `rellenar-gps-icu.ts`), así que conviene traerlo pronto.

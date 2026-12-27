# Rediseño estilo iPhone: dónde va cada efecto

Repaso del 20-dic-2026, pantalla por pantalla, de los cuatro efectos:

- **Crossfade:** fundido cruzado al cambiar de segmento o de rango.
- **Shared element:** el elemento viaja de una pantalla a la siguiente.
- **Magnification:** aumento suave al pasar el ratón o al enfocar y, desde el 27-dic, bajo el dedo (la lupa, más abajo).
- **Blur:** material translúcido.

Reglas comunes a los cuatro:

- Se anima solo `transform` (`scale`, `translate`) y `opacity`.
- Con `prefers-reduced-motion` no hay aumento, y los fundidos quedan sin desplazamiento.
- Todo blur va dentro de `@supports (backdrop-filter…)`, con respaldo opaco.

## Dónde están las piezas

| Efecto | Piezas |
| --- | --- |
| Crossfade | `<CambioDeContenido clave nombre>` y `<Pantalla>` (`components/layout/transiciones.tsx`). `SelectorSegmentado` cambia dentro de `startTransition` para que el fundido se dispare. |
| Shared element | `<Compartido nombre>` y `nombreCompartido`, en el mismo archivo. Los títulos que viajan a una pantalla que aún carga: `components/layout/titulo-que-viaja.tsx`. |
| Magnification | Bloques «MAGNIFICATION» y «MOVIMIENTO Y MATERIAL» de `components/layout/desktop-sidebar.module.css` y `components/ui/shell.module.css`. Con el dedo: `lib/ui/lupa.ts` (la cuenta), `components/ui/usar-lupa.ts` (el gesto) y `components/ui/valor-bajo-el-dedo.tsx` (el punto y su valor). |
| Blur | `components/ui/shell.module.css` (barra de pestañas y franja superior), `components/ui/sheet.module.css` (hojas) y `components/ui/menu-de-acciones.tsx`. En la marca, las tarjetas son opacas (`--vidrio-desenfoque: none`). |

## Pantalla × efecto

| Pantalla | Crossfade | Shared element | Magnification | Blur |
| --- | --- | --- | --- | --- |
| **Barra de pestañas (iPhone)** | Sí: cambiar de pestaña funde la pantalla (`CAMBIAR_DE_PESTANA`). | No: no hay pareja de uno a uno. | **Sí**: el icono bajo el ratón o el foco crece (1,18) y sus vecinos un poco (1,07); en táctil, 1,1 al pulsar y, al deslizar el dedo por la barra, hasta 1,4: al soltar se abre la de debajo. | **Sí**: material al 92 % de superficie. Al 82 %, los rótulos de 13 px se quedaban en 3,8:1 con contenido oscuro debajo; al 92 % pasan de 4,5:1. |
| **Barra lateral (ordenador)** | Sí: el mismo fundido entre secciones. | No. | **Sí**: el icono del enlace bajo el ratón o el foco (1,2) y sus vecinos de arriba y abajo (1,08). | No: es Abismo opaco, y el texto va sobre el color sólido (AA garantizado). |
| **Franja superior al desplazar** | No. | No. | No. | **Sí**: material al desplazar. Va sobre la zona segura y no lleva texto. |
| **Hoy** | **Sí**: el día de la tira (`dia-en-foco`) y la medida de «Esta semana» (Tiempo/Distancia/TSS). | **Sí**: la sesión de hoy pasa a su tarjeta en el detalle del día (`sesion-<id>`), lo hecho por su cuenta a su detalle (`actividad-<id>`) y «Tu semana» a su pantalla (`tu-semana`). | No: tarjetas y gráfica. | No: la cabecera es el degradado de la marca, sin blur. Las cifras van sobre fondo opaco. |
| **Calendario · semana / mes** | **Sí**: semana ↔ mes y semana o mes anterior ↔ siguiente (`periodo-titulo`, `periodo-contenido`). | **Sí**: la ficha de una sesión en la fila del día pasa a su tarjeta en el detalle (`sesion-<id>`). En la Semana, cada sesión de un día con varias es su propio enlace y viaja la suya. | **Sí** en el mes: la lupa de la rejilla, de donde salió la de las gráficas. | No. |
| **Tu semana** (`/calendario/semana`) | **Sí**: una semana en la otra al tocar las flechas (`semana-que-se-ve`), hacia el lado que toca. | **Sí**, como destino de la tarjeta de Hoy (`tu-semana`); su `loading.tsx` lleva el mismo nombre. | **Sí**: los siete días de su gráfica, bajo el dedo (`useBarrasConLupa`), con su cifra. En la tarjeta de Hoy no: es un enlace. | No: tarjetas opacas. |
| **Detalle del día / sesión** | No: las cifras se actualizan al marcar hecho, y `default="none"` evita que eso se anime. | **Sí**, como destino: de Hoy y de la ficha del calendario. Reservado `ejercicio-<id>` para la lista de fuerza → serie en curso (rama de fuerza). | **Sí**: los bloques del perfil bajo el dedo. | No en la cabecera ni sobre las cifras, ni en las barras de acciones de abajo (ver «Las barras de acciones»). Sí en la hoja «Cómo fue» si se abre como hoja. |
| **Analítica** | **Sí**: el periodo 7 d/30 d/90 d/Todo, la métrica y el deporte del tiempo en zonas (`zonas-resultado`), los Totales (`totales-panel`: 28 días/este año/siempre) y el periodo de los Picos (`picos-panel`: histórico/temporada/90 días). **No** en las cifras CTL/ATL/TSB, que se refrescan solas. | **Sí**: la fila de «Más análisis» → el título grande de su detalle (`analitica-<id>`). Hasta el 27-dic iba al rótulo de la barra, que está oculto hasta desplazar. | **Sí** desde el 27-dic: el punto (o la barra) bajo el dedo, con su valor al lado. | **No** sobre gráficas ni cifras: las tarjetas son opacas. |
| **Zonas y umbrales** | En el móvil, el deporte entra con `.aparecer` (tarjetas que se ocultan o se muestran, no un cambio de clave). | No. | **No**: es una tabla. | No. |
| **Actividades · lista** | No. | **Sí** desde el 23-dic: la ficha tocada viaja al héroe del detalle (`actividad-<id>`). React solo nombra la pareja que se forma, no las treinta fichas. | No. | No. |
| **Actividades · detalle** | No. | **Sí**, como destino desde la lista y desde el detalle del día (`actividad-<id>`). Su esqueleto lleva el mismo nombre (sacado de la URL), así que el viaje empieza al tocar aunque los datos tarden. | **Sí**: el punto de cada gráfica bajo el dedo, con su valor. | No. |
| **Rutas y segmentos** | No. | **Sí** desde el 27-dic: el nombre de la fila es el título de su pantalla (`ruta-<id>`, `segmento-<id>`). | No. | No. |
| **Objetivos → Preparar carrera → formulario e informe** | No. | **Sí** desde el 27-dic: el botón se abre en la cabecera (`preparar-carrera`), y el nombre de la carrera viaja al formulario (`carrera-<id>`) y a la portada del informe (`informe-<id>`). | No. | No. |
| **Chat** | No: los mensajes nuevos entran con su propia entrada, no con un fundido cruzado. | No. | No. | No en las burbujas. El menú de acciones de un mensaje, si lo hay, sí. |
| **Ajustes** | Pantalla → subpantalla: el deslizamiento de detalle de siempre. | No. | No: son filas de lista. | No. |
| **Hojas («Cómo fue», filtros)** | — | — | No. | **Sí**: material al 88 % de superficie. La tinta terciaria da ≥ 4,6:1 incluso con la capa oscura detrás. |
| **Menús (`MenuDeAcciones`)** | — | — | No. | **Sí**: el mismo material que las hojas. |
| **Entrada (login, recuperar, alta, enlace, poner contraseña, consentimientos)** | **Sí**: el texto de la cabecera funde al cambiar de pantalla. | **Sí**: la cabecera de marca (`entrada-cabecera`) viaja de una pantalla de entrada a la siguiente. | **Sí**: el botón principal de la tarjeta (1,02) bajo el ratón; no con reduced-motion. | **No**: la tarjeta es opaca, como el resto de la marca. Se probó un desenfoque sobre la cabecera (21-dic) y se quitó: los tokens mandan. Los halos del fondo son degradados radiales, sin `filter`. |

## La lupa bajo el dedo (27-dic-2026)

- **Un gesto para todo** (`useLupa`): sale al deslizar 6 px de lado o al mantener 170 ms; en vertical la página se desplaza, y a menos de 24 px del borde el gesto es del sistema. Mientras dura, el elemento lleva `data-lupa` y el tamaño lo pone el CSS: React no repinta por él.
- **Gráficas:** el punto crece 1,7 y su valor sale a 38 px, **al lado** y no encima: ahí no lo tapa la yema. A la izquierda; cerca del borde izquierdo, a la derecha. Es `aria-hidden`: el lector ya oye el `aria-valuetext` del deslizador.
- **Barras:** como el Dock, con los extremos quietos. Crece el **ancho** y nunca el alto: el alto es el dato.
- **Pestañas:** solo deslizando (10 px), nunca por mantener: un toque lo sigue atendiendo su enlace. Con el dedo 64 px por encima de la barra, soltar no abre nada. Sin vibración.
- **Con reduced-motion** nada crece y el valor se sigue leyendo.

## Las barras de acciones del detalle son opacas

Siguen opacas, pero **no por lectura**. El 26-dic se midió que las letras de debajo se adivinaban a través del desenfoque (1,27:1 y 1,08:1); el 27 se vio que era un fallo de las capturas del Chromium sin ventana de Playwright a densidad 2 o más. En un Chrome normal, a densidad 3, el desenfoque de 20 px no deja leer nada.

El motivo es que no se nota: el botón tapa 48 de los 69 px de la barra y, con el tinte al 82 %, el material solo varía 1,05:1 en claro y 1,07:1 en oscuro. A cambio habría que componer un desenfoque en cada fotograma del desplazamiento. Si se quiere vidrio por aspecto, la lectura no lo impide. Falta verlo en un iPhone.

**Para medir un desenfoque**, `chromium.launch({ channel: "chrome" })`, no el Chromium sin ventana que Playwright usa por defecto.

## Un elemento compartido hacia una pantalla que aún carga (27-dic-2026)

- La pareja solo se forma si la otra punta se pinta en el MISMO cambio que la navegación. Como los datos llegan después, la punta está en el **esqueleto**, con el nombre sacado de la dirección (`useParams` o `useSearchParams`, en su `<Suspense>`: un `loading.tsx` no recibe `params`).
- El esqueleto pinta el texto que se tocó (`EnlaceQueViaja` lo guarda en memoria), y no una barra gris. Al recargar no hay texto guardado y sale el hueco, igual que en el servidor.
- El título de destino mide lo que su texto (`width: fit-content`): si no, el navegador lo estira durante el viaje.
- Con el botón «atrás» del navegador React no anima. Con el «‹» de la app, sí, si la lista sigue en memoria y la fila está a la vista.

## Entrar en una pantalla (23-dic-2026)

Medido en el móvil (375 px, CPU ×4, 3G lenta) contra una Supabase falsa con datos de prueba. Capturas, vídeos y medidas: `Desktop/entrenos-archivo/2026-12-23-transiciones/`.

- **Empuje estilo iPhone** al entrar en un detalle (`IR_AL_DETALLE`): la pantalla nueva llega desde el borde derecho, opaca y con sombra; la vieja se aparta un 30 % y se vela. Al volver (`VOLVER`), al revés. 300 ms (`--dur-empuje`) con la curva de UIKit (`--ease-ios`). Entre pestañas, fundido cruzado. Con reduced-motion, todo es fundido.
- **La pestaña se enciende al tocarla**, no cuando llega la ruta (`app-shell-wrapper.tsx`).
- **Esqueletos que son la pantalla sin datos**: misma maqueta, mismas alturas medidas y mismo orden en el `loading.tsx` y en los `<Suspense>` de la página.
  - Analítica: las baldosas CTL · ATL · TSB de la cabecera con su hueco (`CifrasDeCargaEsqueleto`) y las tarjetas en `components/analitica/esqueletos.tsx`. Antes la cabecera crecía ~190 px al llegar.
  - Ajustes: su propia silueta (`components/cuenta/ajustes-esqueleto.tsx`), con la cabecera verde y las filas de verdad. Antes salían cajas grises sin cabecera.
  - Calendario y Hoy: la tira de días con las mismas tres líneas que la de verdad.
  - Zonas: el aviso de pulso máximo se espera con la pantalla (CLS 0,15 → 0).
- **Revelado**: lo que llega a su hueco se funde y sube `--mov-y` (`.revela`), justo después de que se vaya el esqueleto. Una gráfica aparece entera, nunca vacía primero.
- **Hoy → la sesión**: «Ver la sesión» precarga el día entero (`prefetch`), y la tarjeta viaja a su sitio en el detalle.
- **Toque háptico** ligero al pulsar (`activar-pulsado.tsx`), donde el navegador tiene `navigator.vibrate` (Android). Safari en iOS no lo tiene.
- **Grupo**: no hay perfil de miembro al que viajar; solo lleva el fundido entre pestañas.

## Lo que se ha quitado

- El elemento compartido de las tarjetas en la lista larga de `/actividades` (20-dic). Vuelve el 23-dic: React solo nombra la pareja.
- El desenfoque detrás de las tarjetas (`.vidrio`) en la marca: con tarjetas opacas no se veía, y gastaba GPU en el iPhone.

## Sin comprobar

Las entradas en pantalla del 23-dic sí se han visto, en Chromium sin ventana contra una Supabase falsa (sin sesión real ni producción). Falta verlas en Safari de un iPhone de verdad, que anima las transiciones de vista a su manera. Los contrastes están calculados con los colores de los tokens, no medidos en pantalla.

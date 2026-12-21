# Rediseño estilo iPhone: dónde va cada efecto

Repaso del 20-dic-2026, pantalla por pantalla, de los cuatro efectos:

- **Crossfade:** fundido cruzado al cambiar de segmento o de rango.
- **Shared element:** el elemento viaja de una pantalla a la siguiente.
- **Magnification:** aumento suave al pasar el ratón o al enfocar.
- **Blur:** material translúcido.

Reglas comunes a los cuatro:

- Se anima solo `transform` (`scale`, `translate`) y `opacity`.
- Con `prefers-reduced-motion` no hay aumento, y los fundidos quedan sin desplazamiento.
- Todo blur va dentro de `@supports (backdrop-filter…)`, con respaldo opaco.

## Dónde están las piezas

| Efecto | Piezas |
| --- | --- |
| Crossfade | `<CambioDeContenido clave nombre>` y `<Pantalla>` (`components/layout/transiciones.tsx`). `SelectorSegmentado` cambia dentro de `startTransition` para que el fundido se dispare. |
| Shared element | `<Compartido nombre>` y `nombreCompartido` (`sesion`, `actividad`, `ejercicio`), en el mismo archivo. |
| Magnification | Bloques «MAGNIFICATION» y «MOVIMIENTO Y MATERIAL» de `components/layout/desktop-sidebar.module.css` y `components/ui/shell.module.css`. |
| Blur | `components/ui/shell.module.css` (barra de pestañas y franja superior), `components/ui/sheet.module.css` (hojas) y `components/ui/menu-de-acciones.tsx`. En la marca, las tarjetas son opacas (`--vidrio-desenfoque: none`). |

## Pantalla × efecto

| Pantalla | Crossfade | Shared element | Magnification | Blur |
| --- | --- | --- | --- | --- |
| **Barra de pestañas (iPhone)** | Sí: cambiar de pestaña funde la pantalla (`CAMBIAR_DE_PESTANA`). | No: no hay pareja de uno a uno. | **Sí**: el icono bajo el ratón o el foco crece (1,18) y sus vecinos un poco (1,07); en táctil, 1,1 al pulsar. | **Sí**: material al 92 % de superficie. Al 82 %, los rótulos de 13 px se quedaban en 3,8:1 con contenido oscuro debajo; al 92 % pasan de 4,5:1. |
| **Barra lateral (ordenador)** | Sí: el mismo fundido entre secciones. | No. | **Sí**: el icono del enlace bajo el ratón o el foco (1,2) y sus vecinos de arriba y abajo (1,08). | No: es Abismo opaco, y el texto va sobre el color sólido (AA garantizado). |
| **Franja superior al desplazar** | No. | No. | No. | **Sí**: material al desplazar. Va sobre la zona segura y no lleva texto. |
| **Hoy** | **Sí**: el día de la tira (`dia-en-foco`) y la medida de «Esta semana» (Tiempo/Distancia/TSS). | **Sí**: la sesión de hoy pasa a su tarjeta en el detalle del día (`sesion-<id>`). | No: tarjetas y gráfica. | No: la cabecera es el degradado de la marca, sin blur. Las cifras van sobre fondo opaco. |
| **Calendario · semana / mes** | **Sí**: semana ↔ mes y semana o mes anterior ↔ siguiente (`periodo-titulo`, `periodo-contenido`). | **Sí**: la ficha de una sesión en la fila del día pasa a su tarjeta en el detalle (`sesion-<id>`). Es de uno a uno y hay pocas por semana. | **No** en el mes: es una rejilla de datos. Queda solo el leve encogido al pulsar (`.pulsable`, la respuesta al dedo de toda la app), que no es aumento. | No. |
| **Detalle del día / sesión** | No: las cifras se actualizan al marcar hecho, y `default="none"` evita que eso se anime. | **Sí**, como destino: de Hoy y de la ficha del calendario. Reservado `ejercicio-<id>` para la lista de fuerza → serie en curso (rama de fuerza). | No. | No en la cabecera ni sobre las cifras. Sí en la hoja «Cómo fue» si se abre como hoja. |
| **Analítica** | **Sí**: el periodo 7 d/30 d/90 d/Todo, la métrica y el deporte del tiempo en zonas (`zonas-resultado`), los Totales (`totales-panel`: 28 días/este año/siempre) y el periodo de los Picos (`picos-panel`: histórico/temporada/90 días). **No** en las cifras CTL/ATL/TSB, que se refrescan solas. | No: no hay pareja de uno a uno. | **No**: son gráficas y tablas. | **No** sobre gráficas ni cifras: las tarjetas son opacas. |
| **Zonas y umbrales** | En el móvil, el deporte entra con `.aparecer` (tarjetas que se ocultan o se muestran, no un cambio de clave). | No. | **No**: es una tabla. | No. |
| **Actividades · lista** | No. | **No**: es una lista larga. `ActivityCard compartido={false}`, quitado el 20-dic. | No. | No. |
| **Actividades · detalle** | No. | **Sí**, como destino desde el detalle del día (`actividad-<id>`), que es de uno a uno. | No. | No. |
| **Chat** | No: los mensajes nuevos entran con su propia entrada, no con un fundido cruzado. | No. | No. | No en las burbujas. El menú de acciones de un mensaje, si lo hay, sí. |
| **Ajustes** | Pantalla → subpantalla: el deslizamiento de detalle de siempre. | No. | No: son filas de lista. | No. |
| **Hojas («Cómo fue», filtros)** | — | — | No. | **Sí**: material al 88 % de superficie. La tinta terciaria da ≥ 4,6:1 incluso con la capa oscura detrás. |
| **Menús (`MenuDeAcciones`)** | — | — | No. | **Sí**: el mismo material que las hojas. |
| **Entrada (login, recuperar, alta, enlace, poner contraseña, consentimientos)** | **Sí**: el texto de la cabecera funde al cambiar de pantalla. | **Sí**: la cabecera de marca (`entrada-cabecera`) viaja de una pantalla de entrada a la siguiente. | **Sí**: el botón principal de la tarjeta (1,02) bajo el ratón; no con reduced-motion. | **No**: la tarjeta es opaca, como el resto de la marca. Se probó un desenfoque sobre la cabecera (21-dic) y se quitó: los tokens mandan. Los halos del fondo son degradados radiales, sin `filter`. |

## Lo que se ha quitado

- El elemento compartido de las tarjetas en la lista larga de `/actividades`.
- El desenfoque detrás de las tarjetas (`.vidrio`) en la marca: con tarjetas opacas no se veía, y gastaba GPU en el iPhone.

## Sin comprobar

Nada se ha visto en un navegador: la app va contra producción y no hay credenciales de prueba. Los contrastes están calculados con los colores de los tokens, no medidos en pantalla.

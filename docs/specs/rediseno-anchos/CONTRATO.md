# Contrato del rediseño por ancho de pantalla

> Documento normativo. Lo que aquí se fija NO lo decide cada pantalla por su
> cuenta: es lo que permite que varias manos trabajen a la vez sobre rutas
> distintas y salga una sola app, no catorce.

## 0. El problema, dicho con precisión

La app del atleta **no tiene una vista de escritorio mal hecha: no tiene vista
de escritorio**. El layout `app/(app)/layout.tsx` monta un chrome de móvil
(`components/ui/app-shell.tsx` + `shell.module.css`) que a 1600px hace
exactamente lo que hace a 390px: `h-dvh overflow-hidden`, scroll interno,
cabecera con el logo pegado a un borde y el avatar al otro, y una barra de
cinco pestañas estirada a lo ancho de todo el monitor.

Hay un `components/layout/sidebar.tsx` con variantes `lg:` que parece resolverlo
— pero **es código muerto**: nadie lo monta desde que entró el AppShell. Lo
mismo `topbar.tsx` y `bottom-nav.tsx`. No se «reactivan»: se sustituyen.

## 1. El eje: tres escalones

Son los que `components/agenda/agenda.module.css` ya usa. No se inventa
frontera nueva; se generaliza la que ya había.

| escalón | rango | marco | rejilla base |
|---|---|---|---|
| **móvil** | `< 640px` | pestañas abajo, cabecera pegada | 1 columna |
| **tablet** | `640px – 1023px` | pestañas abajo, cabecera pegada | 2 columnas |
| **escritorio** | `≥ 1024px` | **barra lateral**, sin pestañas | principal + lateral |

En CSS: `@media (min-width: 640px)` y `@media (min-width: 1024px)`.
En Tailwind: `sm:` y `lg:`. **`md:`, `xl:` y `2xl:` quedan prohibidos** en este
rediseño — un eje con cinco cortes es un eje que nadie verifica entero.

No se inventa frontera nueva: son las que `components/agenda/agenda.module.css`
ya usa en sus 20 media queries. Con un matiz que la auditoría destapó y que
conviene decir en voz alta — **ese fichero es código muerto**: nadie importa los
componentes que lo cargan, así que ese diseño de escritorio existe escrito y no
llega a ninguna ruta. No es una frontera que nos inventemos: es una decisión ya
tomada que nunca se enchufó. Ver `HALLAZGOS.md` §4, y **minarla antes de
reinventarla**.

> **Antes de escribir una línea, lee `HALLAZGOS.md`.** Corrige tres cosas que
> parecen razonables desde fuera y son falsas: que el daño sea uniforme (no lo
> es, son dos enfermedades opuestas), que ensanchar sea seguro (rompe las
> gráficas) y que no haya precedentes de escritorio en el repo (los hay, y son
> buenos).

## 2. Invariante dura: el móvil no se toca

Por debajo de 640px la app debe quedar **pixel a pixel como está hoy**. No es
una preferencia estética: el móvil es lo que el atleta usa de verdad, ya está
calibrado (contraste medido token a token, mínimo táctil de 44px, insets de
seguridad) y no entra en esta obra.

Toda regla nueva se escribe **dentro de un `@media (min-width: …)`** o con
prefijo `sm:`/`lg:`. Cualquier cambio a una regla sin envolver es un fallo del
contrato, aunque «se vea mejor».

Prueba de que se respeta: las capturas a 390px de antes y de después del
rediseño deben ser idénticas. La línea base vive en
`diseno/capturas-anchos/BASE/movil/`, capturada desde un worktree en `f38825f`.

### Las dos únicas excepciones sancionadas

Ambas nacen de lo mismo: entrar en el sistema de diseño mueve un píxel del
móvil, y en los dos casos el píxel que se mueve estaba **fuera de norma**.
Cualquier otra diferencia a 390px es un fallo, no una excepción.

1. **`/coach`, cuatro tamaños de letra entran en la rampa `--fs-*`.** Era la
   única pantalla de la app escrita con literales sueltos —incluido un `13,5px`
   que no existía en ningún otro sitio— porque estaba hecha entera con estilos
   en línea. Al convertirla a CSS module, los cuatro se mapearon al escalón más
   cercano de la rampa:

   | elemento | antes | después |
   |---|---|---|
   | nombre del coach (`.name`) | 15px | `--fs-5` (16) |
   | cuerpo del mensaje (`.bubble`/`.body`) | 13,5px | `--fs-4` (14) |
   | título de error (`.falloTitulo`) | 15px | `--fs-5` (16) |
   | etiqueta de día y hora (`.dayLabel`/`.meta`) | 10px | `--fs-1` (11) |

   Son 5.473 píxeles de diferencia en la captura de móvil. **Sancionadas las
   cuatro** (decisión del 27-ago): la alternativa era dejar `/coach`
   permanentemente fuera del sistema tipográfico que respetan las otras trece
   pantallas, y ninguna subida pasa de 1px.
2. **`/objetivos`, la página 10px más alta.** Los cinco campos del formulario
   llevaban `px-3 py-2 text-base` = **42px de alto**, por debajo del mínimo
   táctil de 44px que este repo se impone («ningún control por debajo de
   `--touch`»). Al pasar a la primitiva `inputClassName` suben a 44:
   5 campos × 2px = los 10px medidos. **Es un arreglo de accesibilidad, no una
   regresión** — y de paso recupera el `sm:h-9 sm:text-sm` que el formulario
   se estaba perdiendo por no usar la primitiva.

## 2 bis. El escritorio habla el idioma del móvil

> Directriz del dueño del producto, 27-ago, después de ver las primeras
> capturas: **«hay que mantener el estilo de la parte móvil»**.

Es la regla que faltaba, y va antes que todo lo que sigue porque las gobierna.
El escritorio tiene que parecer **la misma app, más ancha**. No un producto
distinto que casualmente comparte la base de datos.

La invariante del §2 protege el móvil de que el rediseño lo estropee. Ésta
protege lo contrario: que el escritorio no se vaya por su cuenta.

**Lo que está prohibido, en orden de gravedad:**

1. **Inventar vocabulario visual.** Si a ≥640 o ≥1024 aparece un elemento que
   en móvil no existe —una etiqueta, un badge, un separador, un adorno, un
   contenedor— está mal, aunque se vea bien. El caso que destapó la regla: en
   `/calendario` la celda de móvil lleva una barra rayada **anónima** de 4px, y
   el escritorio la convirtió en una ficha con el **nombre del entreno** dentro,
   con su raíl y su tinte. Eso no es la misma app más ancha: es otra celda.
2. **Traicionar la densidad.** Esta app es compacta en el móvil. El escritorio
   debe ser compacto **y** ancho, no espaciado. Celdas altas y medio vacías,
   rellenos que crecen «porque hay sitio» y huecos que pasan de 12 a 32px sin
   una razón son el fallo típico: convierten el ancho ganado en aire, que es
   justo lo contrario de lo que el ancho servía.
3. **Cambiar la jerarquía.** Un título que salta dos escalones de la rampa al
   ensancharse, o un elemento secundario que en escritorio pesa más que el
   principal, reordena la lectura sin permiso.
4. **Romper el modelo mental.** Piezas que en móvil van una debajo de otra
   porque son una secuencia —pasos de un entreno, orden temporal— no pueden
   ponerse en paralelo: se pierde la lectura que justificaba el orden.

**Lo que sí es legítimo**, y es todo lo que hace falta: repartir en columnas lo
que ya existe, dejar de estirar lo que no debe estirarse, mostrar a la vez lo
que en móvil obligaba a navegar, y quitar los afordances que solo tienen sentido
con un dedo. Ninguna de esas cuatro cosas inventa nada.

**La prueba**: pon la captura de móvil al lado de la de escritorio. Si alguien
que conoce la app tiene que preguntar si son el mismo producto, está mal.

## 3. El marco en escritorio

A `≥1024px` el `AppShell` deja de ser un teléfono y pasa a ser un panel:

- **Barra lateral fija**, 240px, a la izquierda, a toda la altura. Contiene la
  marca arriba, la navegación en medio y Ajustes abajo.
- **La barra de pestañas se oculta** (`display: none`), y con ella el
  `padding-bottom` que `.scroll` reserva para no taparse.
- **La cabecera pegada deja de llevar la marca** (ya está en la barra lateral)
  y pasa a ser cabecera de página: título de la ruta a la izquierda, acciones
  de esa pantalla a la derecha.
- El shell **conserva su `position: relative`** y las capas siguen ancladas a
  él, no al viewport. Esa propiedad es lo que permite encuadrarlo; no se pierde.

### La navegación gana sitio

En móvil caben cinco pestañas y por eso `/zonas`, `/strava`, `/tramos`,
`/instalaciones` y `/mi-semana` no tienen entrada propia: se llega a ellas de
rebote. En escritorio **no hay límite de cinco**. La barra lateral lleva dos
grupos:

- **Principal** — Hoy · Calendario · Analítica · Objetivos · Coach
- **Más** — Zonas · Strava · Mi semana · Tramos · Instalaciones

y Ajustes anclado al pie. `nav-config.ts` es la única fuente de ambas listas;
`NAV_ITEMS` (la lista legada) se borra.

## 4. Las primitivas de composición

Las crea el agente del marco en `components/layout/layouts.tsx` +
`layouts.module.css`. **Nadie más las define, y ninguna ruta escribe su propia
rejilla con clases sueltas.** Cuatro piezas, y ninguna acepta un ancho por
parámetro:

| pieza | `<640` | `640–1023` | `≥1024` | para qué |
|---|---|---|---|---|
| `<Page>` | 16px de aire | 20/24px | 24/32px, máx. **1440px**, centrado | envuelve TODA ruta |
| `<Deck>` | 1 col | 2 col | 3 col | barajas de tarjetas iguales |
| `<MainAside>` | apilado | apilado | `2fr / 1fr` | una pieza manda y otra acompaña |
| `<Prose>` | ancho libre | ancho libre | máx. **68ch** | texto seguido y formularios |

`<Page>` es obligatorio en las catorce rutas, **con dos excepciones que la obra
justificó y conviene no volver a marcar como fallo**:

- **`/coach`** — el chat es una cadena de `height: 100%` de arriba abajo
  (contenedor → hilo → compositor pegado al fondo) que el `padding` vertical de
  `<Page>` rompería. En su lugar, `.view` **replica la geometría de `<Page>`**
  en su propio CSS module: mismo tope de 1440, mismo centrado y el mismo
  canalón 16 → 24 → 32. Verificado alineado al píxel: el título del shell, la
  cabecera de la vista y el compositor arrancan los tres en x=272 a 1440.
- **`/sin-vincular`** — vive FUERA del shell y es una pantalla-cartel de un
  párrafo y dos botones. Un lienzo de 1440 no es lo que necesita; su `max-w-md`
  centrado es lo correcto.

Hecha esa salvedad, `<Page>` hace **dos** trabajos opuestos, y esto es lo que la
auditoría obligó a corregir:

- **Frena** las tres rutas que hoy se estiran sin freno (Hoy, Calendario, Coach).
- **Suelta** las once que hoy se ahogan en `max-w-2xl`/`max-w-3xl` y dejan 336px
  de canalón muerto por lado a 1440px. Ahí el trabajo no es acotar: es sustituir
  ese `max-w-*` por `<Page>` + `<Deck>`/`<MainAside>` y ganar densidad.

Regla de medida: **ninguna línea de texto por encima de 90 caracteres**. Si una
pantalla es texto seguido, va en `<Prose>`. Sin excepciones.

### La regla que salva las gráficas

Ninguna gráfica puede recibir más de **~760px**. No es estética: todas son SVG
con `viewBox` de 720 ó 560 y `w-full` **sin `ResizeObserver`**, así que hoy no
se deforman solo porque el `max-w-3xl` las mantiene cerca de su ancho nativo.
Soltarlas a 1400px inflaría alturas y tipografías al doble, y `pmc-chart`
—que usa `preserveAspectRatio="none"`— se estiraría 1,94× solo en horizontal.

La buena noticia es que **la rejilla ya las protege**: `<Deck>` y `<MainAside>`
a 1440px dan columnas de ~690px, justo el ancho nativo de esos viewBox. La
consecuencia práctica es dura y hay que respetarla: **una gráfica nunca va
suelta a ancho de `<Page>`; va siempre dentro de una columna de la rejilla.**
Ensanchar una gráfica a una sola columna de 1440px sería peor que no tocar nada.
Detalle medido en `HALLAZGOS.md` §2.

## 5. Las capas: de hoja a diálogo

`Sheet`, `PushScreen` y `AlertDialog` están escritos como piezas de móvil: la
hoja sube desde abajo (`sheet.module.css` → `.sheetLayer` con
`justify-content: flex-end`, `.sheet` con `border-radius: 22px 22px 0 0` y
`@keyframes sheetUp`). Una hoja de 1600px de ancho asomando por el borde
inferior es lo que más delata una app de móvil estirada.

A `≥1024px`, **el mismo componente** se comporta como diálogo centrado:
`justify-content: center; align-items: center`, ancho máximo 560px, esquinas
redondeadas por los cuatro lados, entrada por escala en vez de por
deslizamiento, y el tirador (`.grabber`) oculto — no se arrastra un diálogo.

Es un cambio **solo de CSS dentro de una media query**: ni un componente nuevo,
ni una rama en JS, ni un `useMediaQuery`. El comportamiento en móvil no cambia.

`PushScreen` sigue igual: a pantalla completa dentro del shell es correcto
también en escritorio para una vista de detalle.

## 6. Quién toca qué (para no pisarse)

| ámbito | dueño |
|---|---|
| `app/globals.css` | **el agente del marco, y nadie más** |
| `components/ui/app-shell.tsx`, `shell.module.css` | el agente del marco |
| `components/layout/*` | el agente del marco |
| `components/ui/sheet.module.css`, `push-screen`, `alert-dialog` | el agente del marco |
| cada ruta y sus componentes | su agente de ruta |

Los agentes de ruta **no editan globals.css ni ningún fichero del marco**. Si
les falta un token o una primitiva, lo reportan; no lo añaden por su cuenta.
Ese es justo el error que este repo persigue en sus propios comentarios: un
token duplicado se desincroniza y vuelve el bug de las cuatro paletas.

## 7. Orden de ejecución

1. **Marco** — en solitario. Barra lateral, media queries del shell, las cuatro
   primitivas, las capas a diálogo. Hasta que esto no exista, nadie más empieza:
   los agentes de ruta programan CONTRA estas primitivas.
2. **Rutas** — en paralelo, por grupos disjuntos.
3. **Verificación** — capturas a 390 / 834 / 1440 de las catorce rutas, y las de
   390 comparadas contra la línea base.

## 8. Cómo se comprueba que está bien

No basta con que compile. Por cada ruta y por cada uno de los tres anchos:

- ninguna línea de texto por encima de 90 caracteres;
- ningún elemento más ancho de 1440px;
- a `≥1024px` no se ve la barra de pestañas, y sí la barra lateral;
- por debajo de 640px, la captura es idéntica a la línea base;
- ningún control por debajo de 44px de alto en móvil y tablet.

> **Este último punto obligó a cambiar código, no solo a comprobarlo.**
> `button.tsx` e `input.tsx` recuperaban la densidad de escritorio en `sm:`
> (640px), así que a partir de ahí los controles bajaban a 36px — y esta lista
> exige 44 hasta 1023. No era una contradicción tonta: el `sm:` se eligió
> cuando «≥640» significaba de hecho «escritorio», y al definir los tres
> escalones ese supuesto dejó de ser cierto. Una tablet de 834px se toca con el
> dedo.
>
> Se vio midiendo `/objetivos`: sus campos pasaron de 42px a todos los anchos
> (mal, por debajo del suelo) a 44 en móvil y **36 en tablet**, o sea peor en
> tablet que antes del rediseño. El corte se movió de `sm:` a `lg:` en los dos
> ficheros de la librería y en los cuatro controles copiados a mano
> (`zonas/loading`, `zones-table`, `sin-vincular`, `not-found`).
>
> La regla que queda, y que vale para futuro: **la densidad no la pide el ancho
> de la pantalla, la pide el ratón** — y el ratón aparece en el mismo sitio
> donde aparece la barra lateral.

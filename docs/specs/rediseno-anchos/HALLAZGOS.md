# Hallazgos medidos (auditoría del 26-ago)

Tres agentes leyeron el repo entero. Lo que sigue está citado con
`fichero:línea` y corrige suposiciones que parecían razonables desde fuera.

## 1. El daño NO es uniforme: hay dos enfermedades distintas

Suponer «todo se estira a 1900px» era falso. Solo **tres** rutas se estiran sin
freno; las otras once ya se acotan solas y sufren lo contrario.

**Enfermedad A — se estira sin freno** (no hay `max-width` en ninguna parte):

- `/` (Hoy) — `hoy.module.css:23` `.body` sin tope. `hoy.module.css` tiene
  **1229 líneas y cero `@media`**. A 1920px: `.heroDesc` (`:406`) da ~250
  caracteres por línea, la tira de 7 días (`:200`) reparte celdas de ~265px
  para un texto de 11px, y «Marcar hecho» (`:512`) se estira a ~1800px.
- `/calendario` — `calendario.module.css:44` `.screen` sin tope. Sus 7 columnas
  (`:164`) dan celdas de **268×56px**, relación 4,8:1, con un número de 11px
  dentro. Su única `@media` de ancho es `max-width: 349.98px` (`:133`).
- `/coach` — burbujas a `maxWidth: 82%` (`channel-thread.tsx:170`) = **1550px
  de burbuja, ~230 caracteres por línea**; el campo de escribir mide ~1830px
  (`composer.tsx:109`).

**Enfermedad B — se queda estrecha y en una sola columna** (once rutas):
`max-w-2xl` (672px) o `max-w-3xl` (768px) centrado. A 1440px eso deja **336px
de canalón muerto por lado**. No se ve *roto*, se ve *desaprovechado*, y es
donde más densidad se puede ganar.

Consecuencia para el contrato: `<Page>` no solo frena — también **suelta**. Las
once rutas de la enfermedad B tienen que crecer y repartirse en rejilla.

## 2. La trampa: ensanchar ROMPE las gráficas

Esto es lo más importante del informe, porque es un daño que hoy no existe y
que el rediseño introduciría si se hace ingenuamente.

Todas las gráficas son SVG con `viewBox` y `className="w-full"`, sin
`ResizeObserver`. Hoy no se deforman **solo porque el `max-w-3xl` las mantiene
cerca de su ancho nativo** (720 ó 560 de viewBox). Si se suelta el tope:

- `pmc-chart.tsx:348` usa `preserveAspectRatio="none"` con altura clavada en px
  (`:108`). A 1400px se estiraría **1,94× en X y 1,0× en Y**: tipografía
  ensanchada al doble y trazos verticales al doble de grosor.
- El resto escala uniforme, así que **la altura y la tipografía crecen con el
  ancho**: `streams-chart` pasaría de ~224px de alto a ~451px con la fuente de
  eje a 25px; `mmp-curve-chart` a 545px de alto y fuente de 19px.
- `activity-card.tsx:138` tiene el sparkline **congelado a 80×40px** por
  atributos `width`/`height`: ese no crecería nunca.
- Mapas con altura clavada: `activity-map.tsx:93` (320px) y
  `mapa-bucle.tsx:60` (220px), sin `invalidateSize` ni `ResizeObserver` — un
  cambio de ancho de ventana no reajusta las teselas.

**Regla que sale de aquí:** ninguna gráfica recibe más de ~760px. La rejilla de
2 columnas a 1440px da ~690px por columna, justo en el ancho nativo de los
viewBox: **la rejilla protege a las gráficas**. Ensanchar a una columna sería
peor que no tocar nada.

## 3. Escritorio recibe HOY menos estructura que móvil

`app/(app)/strava/actividad/[id]/page.tsx:346` — `tabClass` pone `lg:block` a
todas las secciones y `:429` oculta la barra de pestañas con `lg:hidden`. Es
decir: a ≥1024px se **apaga** el sistema de pestañas y se apila el documento
entero (mapa + 4 fichas + hasta 9 fichas + clima + 2 barras de zona + gráfica
de series + cinta de cumplimiento + intervalos + largos/splits + vueltas +
mejores marcas) en una columna de 736px. Es la peor pantalla del lote.

## 4. Código muerto que hay que conocer antes de tocar nada

- **`components/agenda/` está muerto.** Solo se importan `goal-card.tsx` y
  `assignment-action-form.tsx`. Los otros siete (`hero-card`, `compact-card`,
  `week-strip`, `week-header`, `feedback-disclosure`, `agenda-skeleton`,
  `_shared`) no los usa nadie. Por tanto **`agenda.module.css` no se carga en
  ninguna ruta viva** — y ahí dentro están sus **20 media queries**, que son
  justo el diseño de escritorio que hizo falta y nunca se enchufó:
  `.wrap { max-width: 880px; margin: 0 auto }` (`:8`), padding 32px a 1024
  (`:13`), `.heroDesc { max-width: 60ch }` (`:423`), `.steps` a
  `repeat(auto-fill, minmax(220px,1fr))` desde 640 (`:530`).
  **Es intención de diseño ya tomada: hay que minarla, no reinventarla.**
- `components/layout/sidebar.tsx`, `topbar.tsx`, `bottom-nav.tsx` y
  `NAV_ITEMS` — muertos desde que entró el AppShell.
- `components/ui/push-screen.tsx` — **no lo monta nadie**. Grep confirma que
  solo aparece en su propia definición y en un comentario.

## 5. Dos modelos de anclaje contradictorios conviviendo

- `Sheet` y `PushScreen` se anclan al **shell** (`position:absolute`, el
  ancestro posicionado es `.shell`).
- `AlertDialog` (`alert-dialog.tsx:98`) usa `<dialog>` + `showModal()` → se
  promociona al **top layer** del navegador, y ya tiene `max-w-sm` centrado
  (`:152`). **Es la única capa que ya se comporta como diálogo de escritorio.**
- `pair-modal.tsx:87` ya tiene tratamiento explícito hoja-vs-diálogo
  (`items-end sm:items-center`, `max-w-md`).

Hay dos precedentes correctos en el propio repo. El diálogo de escritorio se
copia de ellos; no se inventa.

## 6. Fallos reales encontrados de paso (no son del rediseño, pero se arreglan)

- **Salto de 96px al cargar:** `app/(app)/loading.tsx:27` usa `max-w-3xl`
  (768px) y cubre `/ajustes`, `/perfil`, `/mi-semana`, `/instalaciones` y
  `/tramos` — las cinco renderizan a `max-w-2xl` (672px). Al terminar la carga
  el contenido encoge de golpe.
- **`min-h-11` en las llamadas anula el `sm:h-9` de `button.tsx:52`**, así que
  en escritorio esos botones siguen midiendo 44px: `mi-semana:494`,
  `instalaciones:169/193/298`, `tramos-rutas:120/142`, `tramos:91/123`.
- **`objetivos/event-form.tsx` no usa `inputClassName`** de
  `components/ui/input.tsx` (`:100`,`:114`,`:135`,`:158`,`:213`): pierde el
  `sm:h-9 sm:text-sm` y en escritorio sigue a 16px. Además usa paleta cruda
  (`red-500`, `amber-500`, `sky-500`) en vez de tokens (`:32`,`:38`,`:44`).
- **`zonas/loading.tsx:3`** no espeja su página: es un spinner sin `max-w-*`.
- `not-found.tsx:20` y `global-error.tsx:28` usan `min-h-svh` dentro de un
  `body` que ya es `min-h-full flex flex-col` (`app/layout.tsx:165`): las
  alturas se suman.
  > **Corrección (27-ago): esto solo vale para `not-found.tsx`.**
  > `global-error.tsx` **sustituye** al layout raíz y declara su propio
  > `<body>`, así que ahí no hay ningún `body` externo con el que sumar: su
  > `min-h-svh` es lo correcto y quitarlo rompería la pantalla. Se dejó como
  > estaba, con un comentario en el fichero para que nadie lo «arregle». En
  > `not-found.tsx` y `sin-vincular` sí procedía y se cambió por `flex-1`.
- `/coach` usa fuentes literales (`15px`, `13.5px`, `11px`, `10px`) **fuera de
  la rampa `--fs-*`** que respeta el resto de la app.

## 7. Lo que YA está listo y no se toca

- `app/(auth)/layout.tsx:17` — `grid min-h-svh lg:grid-cols-2`. **El único
  `lg:` de layout de toda la app.** Login y registro están bien en escritorio.
- `app/(app)/calendario/dia/[date]/page.tsx:63` — la única página del núcleo
  que ya se centra y acota.
- `alert-dialog.tsx`, `pair-modal.tsx`, `zone-bars.tsx`,
  `zones-aggregate-chart.tsx`, `compliance-ribbon.tsx`, `best-efforts.tsx`,
  `swim-open-water.tsx`, `athlete-stats-header.tsx`, `activity-weather.tsx`,
  `totals-by-discipline.tsx`, `weekly-summary.tsx`, `privacidad/page.tsx`.
- Las tres tablas de Strava (`laps`, `splits`, `swim-lengths`) ya tienen patrón
  dual tarjetas-móvil / tabla-escritorio con corte en `sm:`. Su
  `overflow-x-auto` es peso muerto, pero la estructura es correcta.

> **Corrección (27-ago) — esta sección se equivocaba en un punto.** Daba por
> buenas las zonas de `strava/actividad/[id]:579` («`grid-cols-1 lg:grid-cols-2`,
> el único `lg:grid-cols-*` de las páginas»). **Nunca funcionó.**
>
> La causa es que `cn` es `twMerge`, y twMerge resuelve conflictos a favor de la
> ÚLTIMA clase. En `cn("grid", tabClass)` el `block`/`hidden` que devuelve
> `tabClass` mata al `grid`. Consecuencia real y antigua, anterior a este
> rediseño: **las fichas secundarias llevan desde siempre apiladas a una por
> fila a cualquier ancho, y las dos tarjetas de zonas nunca se han repartido en
> dos columnas.** Se veía «bien» en la auditoría porque la clase estaba escrita
> en el fuente; en el DOM no llegaba.
>
> Lección de método, más cara que el bug: **leer la clase en el fuente no prueba
> que esté aplicada.** Con `twMerge` de por medio hay que mirar el DOM.
>
> El arreglo se hizo solo con prefijo (`sm:grid`, `lg:grid` puesto después de
> `tabClass`), que twMerge no cruza con las clases sin prefijo: tablet y
> escritorio quedan como siempre se quiso y el teléfono no se entera. **El
> apilado en móvil sigue ahí a propósito** — corregirlo movería la línea base.

## 8. Aviso sobre `md:` y `lg:` que disparan por viewport

`power-duration-curve.tsx:302` y `pace-curve-chart.tsx:99` ya usan
`md:grid-cols-[1fr_220px]` y `lg:grid-cols-[2fr_1fr]`. Disparan por
**viewport**, no por contenedor: a 1024px de pantalla se activan dentro de una
columna de ~696px y el panel lateral se come un tercio del gráfico justo en el
peor momento. Con la barra lateral de 240px encima, esto empeora. Hay que
revisarlos.

# Las primitivas de composición

> Documento de USO. El contrato dice qué debe pasar; esto dice cómo se escribe
> y qué sale exactamente por pantalla. Los números de aquí están **medidos en
> el navegador**, no deducidos del contrato: donde uno y otro discrepen, manda
> lo medido y está señalado.

Viven en `components/layout/layouts.tsx` (+ `layouts.module.css`). Son Server
Components: no llevan `"use client"`, no tienen estado y no miden la ventana.

```tsx
import { Page, Deck, MainAside, Prose } from "@/components/layout/layouts";
```

## 0. Las cinco reglas que no se negocian

1. **`<Page>` envuelve TODA ruta.** Las catorce, sin excepción. Sustituye al
   `<div className="mx-auto w-full max-w-2xl px-4 py-6">` que hoy se repite
   diecisiete veces con dos anchos distintos.
2. **Ninguna acepta un ancho por parámetro.** Ni prop, ni variante, ni un
   `max-w-*` colado por `className`.
3. **Por debajo de 640px no se toca nada.** Toda regla nueva va dentro de un
   `@media (min-width: …)` o con prefijo `sm:`/`lg:`. `md:`, `xl:` y `2xl:`
   están prohibidos.
4. **Ninguna línea de texto por encima de 90 caracteres.** Si una pantalla es
   texto seguido, va en `<Prose>`.
5. **Ninguna gráfica va suelta a ancho de `<Page>`.** Siempre dentro de una
   columna de la rejilla. Ver §5, que es el punto donde este rediseño puede
   romper algo que hoy funciona.

## 1. La firma real

| pieza | props | elemento |
|---|---|---|
| `<Page>` | `children`, `className?` | `<div>` |
| `<Deck>` | `children`, `className?` | `<div>` |
| `<MainAside>` | `children`, **`aside` (obligatorio)**, `className?` | `<div>` + dos `<div>` de columna |
| `<Prose>` | `children`, `className?` | `<div>` |

`className` es para lo que **no** es ancho: separación respecto a lo de arriba,
un fondo, un `id`. Si le metes un `max-w-*`, un `w-[…]`, un `px-*` o un
`container`, se rompe la alineación con el título de la cabecera pegada, que
usa estas mismas medidas.

## 2. Lo que hace cada una, escalón por escalón

Medido con la barra lateral de 240px ya descontada a partir de 1024px.

### `<Page>` — el lienzo de una ruta

| ventana | ancho del lienzo | relleno (bloque / lateral) | contenido útil |
|---|---|---|---|
| 320 | 320 | 24 / 16 | 288 |
| 390 | 390 | 24 / 16 | 358 |
| 640 | 640 | 24 / 24 | 592 |
| 834 | 834 | 24 / 24 | 786 |
| 1023 | 1023 | 24 / 24 | 975 |
| 1024 | 784 | 24 / 32 | 720 |
| 1440 | 1200 | 24 / 32 | 1136 |
| 1920 | **1440** (tope) | 24 / 32 | 1376 |

El relleno **vertical se queda en 24px** en los tres escalones: son los `py-6`
que las once rutas pintan hoy, así que a 390px no se mueve un píxel, y una
página cuyo aire de arriba encoge según crece la ventana se lee como un fallo.
Lo que crece es el lateral: 16 → 24 → 32.

```tsx
export default async function Objetivos() {
  return (
    <Page>
      <h1 className="text-2xl font-semibold">Objetivos</h1>
      <Deck>{eventos.map((e) => <EventCard key={e.id} {...e} />)}</Deck>
    </Page>
  );
}
```

**No hace:** cabecera (la pone el shell), scroll (scrollea el shell), fondo
propio, ni anidarse dentro de otro `<Page>`.

**Error típico:** dejar el `mx-auto w-full max-w-2xl px-4 py-6` de fuera *y*
meter `<Page>` dentro. El `max-w-2xl` gana y la ruta se queda en 672px para
siempre. Se sustituye, no se envuelve.

### `<Deck>` — baraja de tarjetas iguales

**No son tres columnas fijas.** A partir de 1024px la rejilla se autorregula
(`repeat(auto-fill, minmax(340px, 1fr))`), y esto es lo que sale de verdad:

| ventana | 320 | 390 | 640 | 834 | 1023 | 1024 | 1200 | 1280 | 1440 | 1680 | 1920 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **columnas** | 1×288 | 1×358 | 2×288 | 2×385 | 2×480 | 2×348 | 2×436 | 2×476 | 3×363 | 3×443 | 3×443 |
| hueco | 12 | 12 | 16 | 16 | 16 | 24 | 24 | 24 | 24 | 24 | 24 |

Léelo antes de diseñar: **entre 1024 y ~1370 salen DOS columnas, no tres.**
Diseñar contra tres columnas imaginarias en esa banda es el error que este
documento existe para evitar. Tres nunca es un mínimo, es un techo — y se
cierra solo, porque cuatro columnas pedirían 4×340 + 3×24 = 1432px y el tope de
`<Page>` deja el contenido en 1376px como mucho.

Cada hijo directo es una casilla. La lista va como hijos sueltos, **no**
envuelta en otro div: un envoltorio intermedio colapsa las N tarjetas en UNA
casilla y la rejilla no sirve de nada.

```tsx
<Deck>
  {actividades.map((a) => <ActivityCard key={a.id} actividad={a} />)}
</Deck>
```

**No hace:** ordenar, paginar, aceptar el número de columnas por parámetro, ni
servir para piezas de tamaños dispares — para eso está `<MainAside>`.

**Error típico:** `<Deck><div>{items.map(…)}</div></Deck>`.

### `<MainAside>` — una pieza manda, otra acompaña

| ventana | principal / acompañante |
|---|---|
| ≤1023 | apilado, la principal primero |
| 1024 | 464 / 232 |
| 1200 | 581 / 291 |
| 1280 | 635 / 317 |
| 1440 | 741 / 371 |
| ≥1680 | 901 / 451 |

```tsx
<MainAside aside={<FichaDeDatos actividad={a} />}>
  <MapaDeLaActividad actividad={a} />
</MainAside>
```

`aside` es **obligatorio**: un `<MainAside>` sin acompañante es un div. Si la
pieza de al lado puede no existir, elige entre `<MainAside>` y el flujo normal;
no pases `aside={null}`.

**No hace:** invertir el orden (el acompañante nunca va a la izquierda),
cambiar la proporción por parámetro, ni anidarse.

**Error típico:** meter una gráfica en la columna principal sin acotarla. Ver §5.

### `<Prose>` — texto seguido y formularios

| ventana | ancho |
|---|---|
| <1024 | libre (sin tope) |
| ≥1024 | `68ch` — **721px medidos** con la Geist a 16px |

> **Corrección (27-ago).** Aquí ponía «~605px». Es falso: medido en navegador
> son **721px**, 116px más. La causa es que el `ch` de la Geist mide 0,663em
> (9,28px a 16px de cuerpo), no el ~0,5em que uno supone. Cualquier cuenta
> hecha contra el 605 está mal.
>
> De la misma medida sale un aviso sobre `--layout-measure-desc: 60ch`: son
> **~90 caracteres de texto corrido**, no 60. Es decir, el token cae
> exactamente sobre el límite de 90 del CONTRATO §4 — usarlo tal cual te deja
> en el borde, sin margen. Si se quiere holgura, se baja el número en
> `globals.css`; no se parchea ruta por ruta.

```tsx
<Page>
  <Prose>
    <h1>Privacidad</h1>
    <p>Tus datos de entrenamiento…</p>
  </Prose>
</Page>
```

**No se centra.** Vive dentro de `<Page>`, que ya está centrado, y deja libre
lo que queda a su derecha. **No** da estilos tipográficos: no es el `prose` de
Tailwind Typography, solo pone el tope de medida.

**Error típico:** usarlo como contenedor de la ruta en vez de `<Page>`. El
orden es siempre `<Page>` fuera, `<Prose>` dentro.

## 3. Los tokens que puedes usar

En `app/globals.css`. **No los redefinas en tu ruta**: un número de maqueta
duplicado se desincroniza igual que un color duplicado — es exactamente lo que
produjo el salto de 96px del esqueleto de carga.

| token | valor | para qué |
|---|---|---|
| `--layout-page-max` | 1440px | tope de `<Page>`. No lo uses tú. |
| `--layout-sidebar` | 240px | barra lateral. No la uses tú. |
| `--layout-measure` | 68ch | medida de `<Prose>`. No la uses tú. |
| `--layout-measure-desc` | **60ch** | descripción debajo de un título **dentro de una tarjeta**. Esta sí. |
| `--layout-grid-min` | **220px** | rejilla auto-regulada de piezas de UNA LÍNEA: `repeat(auto-fill, minmax(var(--layout-grid-min), 1fr))`. Esta sí. |
| `--layout-deck-min` | 340px | mínimo de columna del `<Deck>`. No lo uses tú. |
| `--layout-chart-max` | **760px** | techo duro de una gráfica. Esta sí, y es obligatoria. Ver §5. |

`--layout-measure-desc` y `--layout-grid-min` salen de
`components/agenda/agenda.module.css` (`:423` y `:530`), que es diseño de
escritorio ya decidido y nunca enchufado. **Es carpeta muerta: se lee, no se
importa y no se borra.**

Ojo con la diferencia entre `--layout-grid-min` (220px) y `--layout-deck-min`
(340px), porque parece un descuido y no lo es: 220px está calibrado para piezas
de UNA LÍNEA («4× 400m Z3»). Aplicado a tarjetas devuelve 3 columnas de 224px a
1024 de ventana y llega a 5 columnas de 256px en un monitor grande.

## 4. Lo que ya pone el marco y no tienes que hacer

- **Cabecera de página.** A partir de 1024px la cabecera pegada deja de llevar
  la marca y muestra el nombre de la ruta, sacado de `nav-config.ts`. Tu página
  **no** tiene que empujar su título a ninguna parte; tu `<h1>` interno sigue
  siendo tuyo.
- **Barra lateral** con los dos grupos y Ajustes al pie. `/tramos` e
  `/instalaciones`, que hoy son rutas huérfanas sin un solo enlace que lleve a
  ellas, ya tienen entrada.
- **Hojas.** `Sheet` se comporta como diálogo centrado de 560px a partir de
  1024px. Es solo CSS: **no** cambies nada en tu llamada, no metas un
  `useMediaQuery` ni una rama en JS.
- **Aire al fondo.** El hueco que `.scroll` reservaba para la barra de pestañas
  desaparece en escritorio. No añadas `pb-*` para compensar.
- Hay un hueco conocido: **no existe todavía un sitio donde poner las acciones
  de la pantalla** en la derecha de la cabecera. Si tu ruta lo necesita,
  repórtalo — no inventes la API.

## 5. La regla que salva las gráficas

Es el punto donde este rediseño puede introducir un daño que **hoy no existe**.

Todas las gráficas de la app son SVG con `viewBox` de 720 ó 560 y
`className="w-full"`, **sin `ResizeObserver`**. Escalan uniforme: al ensanchar
crecen también la altura y la tipografía. Medido — `streams-chart` a 1400px
pasa de 224px de alto a 451px con la fuente del eje a 25px; `mmp-curve-chart` a
545px de alto y fuente de 19px; y `pmc-chart`, que usa
`preserveAspectRatio="none"`, se estira **1,94× solo en horizontal**: letras al
doble de ancho y trazos verticales al doble de grosor. Si hoy no se ve roto es
únicamente porque el `max-w-3xl` las mantiene cerca de su ancho nativo.

De ahí la regla, y las dos consecuencias prácticas:

- **Dentro de un `<Deck>` estás a salvo.** La columna más ancha que llega a dar
  son 476px (a 1280 de ventana, con dos columnas). Nunca se acerca al techo.
- **Dentro de la columna principal de un `<MainAside>`, NO.** Cruza los 760px
  por encima de ~1468px de ventana y llega a 901px. Ahí la gráfica necesita
  además lo suyo:

```css
.grafica {
  max-width: var(--layout-chart-max);
}
```

**Ensanchar una gráfica a una sola columna de 1440px es peor que no tocar
nada.** Y ojo con `power-duration-curve.tsx:302` y `pace-curve-chart.tsx:99`,
que ya usan `md:grid-cols-[1fr_220px]` y `lg:grid-cols-[2fr_1fr]`: disparan por
**viewport**, no por contenedor, así que a 1024px de pantalla se activan dentro
de una columna de ~700px y el panel lateral se come un tercio del gráfico justo
en el peor momento. Con la barra lateral encima, empeora. Hay que revisarlos.

## 6. Cómo compruebas que tu ruta está bien

Por cada uno de los tres anchos (390 / 834 / 1440):

- ninguna línea de texto por encima de 90 caracteres;
- ningún elemento más ancho de 1440px;
- a ≥1024 no se ve la barra de pestañas y sí la barra lateral;
- **a 390px la captura es idéntica a la línea base** — esta es la dura;
- ningún control por debajo de 44px de alto en móvil y tablet;
- ninguna gráfica por encima de 760px.

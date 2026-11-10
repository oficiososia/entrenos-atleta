SISTEMA LISTO

# Guía de estilo de la interfaz de Nexo (pulido, 9-nov-2026)

Esta guía no sustituye a `HANDOFF.md` ni a `AMANECER.md`. Son las reglas que hacen que cada pantalla parezca del mismo sistema. Todo lo que aparece aquí vive en `app/globals.css` y en dos componentes de `components/ui/`. **Un concepto, un sitio:** no se copia ningún valor en un módulo.

## 1. Radios: cinco niveles y ninguno más

| Token | Valor | Para qué |
|---|---|---|
| `--radio-pildora` | 999px | **Todos los botones** (`<Button>`, cualquier variante y tamaño), chips, días, filtros y la cápsula de búsqueda suelta |
| `--radio-hoja` | 20px (= `--radius-sheet`) | Hojas inferiores, solo en las esquinas de arriba |
| `--radio-tarjeta` | 26px (= `--radius-tarjeta`) | La tarjeta de Amanecer (`.vidrio`) |
| `--radio-control` | 10px | **Campos**: `<Input>`, `<Select>`, `<Textarea>`, fecha nativa (todo lo que use `inputClassName`). Menús emergentes y la entrada de la barra lateral |
| `--radio-pequeno` | 6px | Insignias, casillas de dato y miniaturas |
| `--radio-minimo` | 6px | Suelo de la regla concéntrica |

Si un radio no es uno de estos ni el `--radio-interior` de su caja, es un error. Hoy se ven 12, 14, 16, 18 y 22 sueltos. Las zonas Z1–Z8 se quedan en 4px porque son dato.

## 2. La regla concéntrica

Un elemento que va **dentro** de una caja redondeada y está cerca de su esquina lleva:

```
radio interior = radio exterior − separación (relleno + borde), con un mínimo de --radio-minimo
```

No se calcula a mano. La caja lleva la clase `.concentrica`, que pone su radio y su relleno y deja a sus hijos el `--radio-interior`:

```css
/* el módulo de la caja: solo las dos variables, nunca padding ni border-radius sueltos */
.panel { --relleno: 8px; }            /* className="vidrio concentrica …" */
.fila  { border-radius: var(--radio-interior); }   /* 26 − 8 − 1 = 17 */
```

Si `--radio-exterior` no se cambia, vale `--radio-tarjeta` y `--relleno` vale 16, así que el interior es 9. Por eso `--radio-control` vale 10: un control pegado a la tarjeta normal casa con ella tanto dentro como fuera.

**Antes / después** (la queja del dueño):

| | Tarjeta | Campo | Botón |
|---|---|---|---|
| Antes, selector de sitio del Tiempo | 26 | 6 | 8, y 44 de alto frente a 48 |
| Después | 26, con relleno 8 | cápsula de 17 | 12 (17 − 4 − 1), dentro de la cápsula |

Las píldoras van aparte: una píldora en medio de una tarjeta (un chip o una acción) no toca la esquina y se queda en píldora. En un formulario, el campo lleva `--radio-control` y el botón es píldora, **los dos a 48** (decisión del dueño, punto 7): lo que casa es la altura. La excepción es la cápsula de búsqueda, donde el botón va **dentro** del campo y toma el radio concéntrico.

## 3. Controles: una sola altura

| Token | Valor | Para qué |
|---|---|---|
| `--control-alto` | 48px | Campo de texto, select, cápsula de búsqueda y **botón normal** (`md`, `lg`, `grande`) |
| `--control-chip` | 40px | Chip de elección (día, sitio, filtro, opción del segmentado), **botón compacto** (`sm`), botón de icono y flecha de un desplazable. La diana sube a 44 con la clase `.diana` |
| `--control-relleno` | 4px | Hueco entre la cápsula y el botón de dentro |
| `--touch` | 44px | Suelo táctil, sin excepciones |

Un botón que va junto a un campo **no se pone suelto al lado**: va dentro de la cápsula (ver el punto 4). Así la fila mide siempre `--control-alto` y no aparecen parejas 48/44.

No hay más alturas: ni 44 ni 54 sueltos, ni la densidad de escritorio (32/36) que tenía `<Button>`. El 44 es el suelo **táctil**, no una altura: lo da `.diana` (`app/globals.css`), un `::after` centrado de 44 × 44 que pone un control de 40 sin hacerlo crecer.

## 4. `<CampoDeBusqueda>` (`components/ui/campo-de-busqueda.tsx`)

Junta el campo y el botón de buscar en una sola cápsula de 48. El botón mide 38 y su diana llega a 44.

- `forma="pildora"` (por defecto): para ponerlo suelto sobre la página o el cielo.
- `forma="interior"`: dentro de una caja `.concentrica`, donde toma su `--radio-interior`.
- `material="superficie" | "vidrio"`: el vidrio es el de `.vidrio-pastilla`, para ponerlo sobre el cielo.
- `textoBoton="Buscar"`: pone texto en el botón en lugar de la lupa. Sirve para «Dónde entrenar».
- Foco: el campo enfoca **la cápsula entera**, con borde en tinta y halo latón al 35 %, el mismo del campo del handoff. Nunca un anillo dentro de otro. El botón conserva el anillo latón global cuando se llega con el teclado.
- Se quita la X nativa de `type=search`: sale distinta en cada navegador (azul en Chrome).

```tsx
<CampoDeBusqueda valor={t} alCambiar={setT} alBuscar={buscar}
  etiqueta="Buscar un municipio" placeholder="Añadir un municipio"
  material="vidrio" campo={{ maxLength: 80, autoComplete: "address-level2" }} />
```

Se usa en `BuscadorDeSitios`, que comparten Comparar, el selector de sitio y Ajustes › Tus sitios para el tiempo. Le toca sustituir a la pareja `<Input> + <Button size="icon">` de «Dónde entrenar».

## 5. `<DesplazableHorizontal>` (`components/ui/desplazable-horizontal.tsx`)

En el móvil no hay barras de scroll (regla global), así que una fila cortada por el borde parece rota. **Toda fila que se desliza en horizontal usa esta pieza.**

- Desvanece el borde por el lado donde **hay** más, y solo por ese lado: el fundido mide lo que queda por ver a ese lado, hasta 44px. Si en total sobran menos de 8px no hay ni fundido ni flechas (`desborde-horizontal.ts`).
- Pone una flecha a ese lado (solo si queda desplazamiento real, más de 8px), de 40 con diana de 44. Avanza una página (el 80 % de lo visible) y desaparece al llegar al final. Si tenía el foco, lo pasa a la otra flecha o al primer o último elemento.
- `scroll-snap` de proximidad sobre los hijos directos. Al montar, trae a la vista el elegido (`aria-pressed`, `aria-current` o `aria-selected`).
- Accesibilidad: `role="group"` con `etiqueta`, flechas con nombre («Ver días anteriores», «Ver días siguientes») y `aria-controls` a la pista. Los hijos siguen en el orden de tabulación.
- `prefers-reduced-motion`: salta sin animar.
- `tono="cielo"` pone las flechas en vidrio para «El tiempo».

```tsx
<DesplazableHorizontal etiqueta="Día" anteriores="Ver días anteriores"
  siguientes="Ver días siguientes" clasePista={styles.diasPista}>
  {dias.map(…)}
</DesplazableHorizontal>
```

Tiras que tienen que pasar a esta pieza en la fase 2: la tira de horas del Tiempo, los rankings de Grupo, los filtros de Actividades y la tabla de totales de Analítica a 320. Una tira que **cabe** (los siete días de Hoy) no la necesita.

## 6. Otras reglas cortas

- **Botones**: ver el punto 7.
- **Iconos**: 16 solo en chips, 20 en botones y filas, y 24 en la barra. Nunca 14, 15, 18 ni 22 sueltos.
- **Foco**: un solo anillo latón global. Un componente no pinta el suyo salvo el campo (halo) y la cápsula.
- **Sombras**: en reposo, solo la del vidrio (`--sombra-vidrio`). Una flecha flotante lleva `0 2px 8px rgb(18 26 38 / .14)`.
- **Texto**: no se corta nada que lleve datos. Si no cabe, se parte la línea (`text-wrap: balance`) antes de poner elipsis, y nunca se corta un placeholder.

## 7. Botones, campos y chips (fase 2, 9-nov-2026)

**Decisión del dueño:** el botón es PÍLDORA y el campo lleva radio de CONTROL (10). Todo sale de tres piezas de `components/ui/` y ninguna pantalla pone radio ni alto a un botón, un campo o un chip.

### `<Button>` (`components/ui/button.tsx`)

Una sola familia, siempre `--radio-pildora`. Las variantes conservan sus nombres (API estable) y este es su sentido:

| Variante | Papel | Aspecto |
|---|---|---|
| `oro` | **Primaria**, una por pantalla | Material `.boton-oro` (oro, tinta `--oro-tx`, sombra latón) |
| `brand` | Primaria antigua | Se pinta **igual que `oro`** (antes Noche: eran dos marcas de principal) |
| `outline` | **Secundaria** | Superficie, borde 1 px, texto en tinta |
| `default` | El gris de antes | Se pinta **igual que `outline`** |
| `danger` | **Peligro** (borrar la cuenta, quitar) | Píldora **roja rellena** (`--color-danger-text`; tinta blanca en claro, Noche en oscuro). Desactivada, contorno rojo sobre superficie |
| `ghost` | **Fantasma**: iconos sueltos, acciones de poco peso | Sin fondo ni borde, texto apagado |
| `tertiary` | **Enlace** | Sin fondo, subrayado a 4 px |

| Tamaño | Alto | Uso |
|---|---|---|
| `grande` | 48, a todo el ancho, `--fs-5-5` | LA acción principal (`.boton-grande`). `oro`/`brand` en `lg` salen así solos. Su secundario de al lado, `outline` `grande`. Más estrecho: `sm:w-auto` |
| `lg` | 48, texto 16 | Normal |
| `md` (por defecto) | 48, texto 14 | Normal; casa con un campo al lado |
| `sm` | 40 + `.diana` | Compacto: dentro de una tarjeta, en una fila de chips, en una hoja |
| `icon` | 40 × 40 redondo + `.diana` | Botón de icono |

El desactivado es común (surface-2, texto apagado, el contorno se queda). Un botón que carga sigue con su color. `buttonClassName({ variant, size })` da las mismas clases a un `<Link>`; vive en `components/ui/button-clases.ts`, sin `"use client"`, así que vale también en un componente de servidor (no hace falta envoltorio).

### Campos (`components/ui/input.tsx`, `select.tsx`)

`inputClassName`: 48 de alto, `--radio-control`, borde 1 px, texto a 16 (iOS no hace zoom). **Foco** igual que la cápsula de `<CampoDeBusqueda>`: borde en tinta + halo latón al 35 % (`0 0 0 3px`), sin el anillo global (clase `campo`). Error: `aria-invalid` pone el borde rojo. Hay `<Input>`, `<Select>` (con su chevron) y `<Textarea>` / `textareaClassName` (128 de mínimo, estirable en vertical); no se escribe `cn(inputClassName, "h-auto …")` en una pantalla.

### Chips (`components/ui/casilla.tsx`)

`<Casilla>` / `casillaClassName(activa, forma)` es **el** chip de elección: días, material, vaso, prioridad, filtros y opciones. Píldora de 40 con `.diana`, borde 1 px; elegido en Noche (`--color-brand-solid`), libre solo borde; el mismo peso en los dos estados. `forma="cuadrada"` llena su columna (los días), `"ficha"` mide su texto y parte en dos líneas antes que salirse. Un filtro que es enlace usa `casillaClassName`, no copia la forma. Las opciones del `<SelectorSegmentado>` también miden 40 con `.diana` (pista de 46).

### Lista de Ajustes (`components/cuenta/lista-de-ajustes.tsx`)

Icono de fila 20 y chevron 16. El chip ámbar «Falta…» va **siempre** debajo del título, al principio de la línea del detalle.

### Hojas (`components/ui/sheet.tsx`)

Margen lateral común `--relleno-hoja` (16 en móvil, como la página; 24 en el diálogo de escritorio): quien sangra a todo el ancho usa la variable, nunca un número. Título con `<SheetTitulo>` (20/700, siempre igual) y, si hace falta, `<SheetDescripcion>` (15/400, apagada). El cuerpo de la hoja va a 16, nunca más grande que el de la página. El cierre estándar es `<SheetAcciones>` con su botón (una sola acción: `outline` `grande`, a todo el ancho).

### Titulares y rótulos

La interletra de `h1`–`h3` vive en `@layer base`: un `.rotulo` (versalitas, 0.08em) o una utilidad `tracking-*` en el titular le ganan siempre.

### Tableta (640–1023)

`<Page>` frena el contenido en 592 centrado con su relleno lateral; el fondo (el cielo) sigue a todo el ancho. `<MainAside>` abre sus dos columnas desde 1024.

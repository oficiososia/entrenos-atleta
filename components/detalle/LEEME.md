# `components/detalle/`: piezas compartidas de una pantalla de detalle

Las usan la ficha de la sesión planificada (`components/detalle-sesion/`) y el
detalle de la actividad hecha. Son solo la armadura de la pantalla empujada
(dirección A · Ficha, 23-dic-2026): no saben nada de sesiones ni de actividades.
Todo sale de tokens de `app/globals.css` (radios 12 / 10 / 8, hojas 14).

## Orden en la página

```tsx
<LienzoDeFicha>
  <CabeceraDeFicha volver={...} titulo={...} icono={...} linea={...} acciones={...} compartido={...} />
  <CuerpoDeFicha>
    <CifrasDeCabecera cifras={[...]} />
    <SeccionDeFicha titulo="Paso a paso">
      <TarjetaDeFicha>...</TarjetaDeFicha>
    </SeccionDeFicha>
  </CuerpoDeFicha>
  <BarraDeAccion>{/* un botón, a lo sumo dos */}</BarraDeAccion>
</LienzoDeFicha>
```

## Piezas

| Pieza | Props | Qué hace |
| --- | --- | --- |
| `LienzoDeFicha` | `children`, `className?` | El lienzo. Mide como poco la pantalla y, en el móvil, quita la barra de pestañas mientras está montado (regla `:has()` de su CSS; el shell no se toca). |
| `CabeceraDeFicha` (cliente) | `volver: { href, texto }`, `titulo`, `icono`, `tinte?`, `tinteDelTexto?`, `iconoDoble?`, `linea?`, `acciones?`, `compartido?`, `idDelTitulo?` | La vuelta con el nombre del origen, el icono y el título grande, que se pliegan en una barra con desenfoque al desplazar. `compartido` es el nombre del elemento compartido (`nombreCompartido.sesion(id)`): envuelve icono y título juntos. `acciones` va a la derecha de la barra (el «⋯»). |
| `CuerpoDeFicha` | `children`, `className?` | La columna del contenido, con su margen y su hueco para la barra de abajo. |
| `CifrasDeCabecera` | `cifras: CifraDeCabecera[]`, `className?` | La fila de cifras de cabecera (2 a 4). `CifraDeCabecera = { etiqueta, valor, unidad?, texto? }`; `texto` es para un valor que no es número («Suave»). |
| `SeccionDeFicha` | `titulo`, `detalle?`, `id?`, `children`, `className?` | Una sección con su `h2` y, a la derecha, un detalle corto. |
| `TarjetaDeFicha` | `children`, `className?` y atributos de `div` | La tarjeta de 12 de radio. |
| `ChipDeFicha` | `children`, `tono?: "acento" \| "hecho" \| "aviso"` | El chip de 8 de radio de la línea de la fecha. |
| `BarraDeAccion` | `children`, `etiqueta?` | La barra pegada abajo, con desenfoque y zona segura. Lleva `data-barra-de-accion`. `CuerpoDeFicha` ya reserva su alto: la última fila nunca queda tapada. |
| `claseDelBotonRedondo` | (clase) | El botón redondo de 44 de la barra de arriba, para el «⋯». |
| `HuecoDeFicha` | `className?`, `style?` | Un bloque del esqueleto de carga. |

## Reglas

- El desenfoque solo va en las dos barras (capas flotantes), nunca en el contenido.
- Con «reducir movimiento» la cabecera no se desliza: solo funde.
- Los botones de `BarraDeAccion` son los de la casa (`buttonClassName({ variant: "oro", size: "grande" })`).
- La barra de arriba reparte `minmax(max-content, 1fr)` a los lados: la vuelta y el «⋯» nunca se encogen; el que se corta es el título.

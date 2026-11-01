# Handoff: Rebranding Nexo — app del atleta (`entrenos-atleta`)

> Copia del `README.md` del paquete `design_handoff_nexo_rebrand` del proyecto
> de Claude Design «Sistema de diseño Nexo» (28-oct-2026). Junto a este fichero:
> `nexo-tokens.css` (todos los valores) e `iconos.json` (los 20 iconos).

## Overview
Nueva identidad y sistema visual de **Nexo**, aplicados a la app del atleta. Sustituye la paleta, la tipografía, el logotipo, el icono de app y el set de iconos. **No cambia** ninguna familia de color con significado de dato: zonas Z1–Z8, disciplinas, métricas y estados de cumplimiento se quedan con los valores exactos de hoy.

Objetivo para Claude Code: aplicar el rebranding en `entrenos-atleta` sin romper consumidores, empezando por `app/globals.css`.

## About the Design Files
Los ficheros de este paquete son **referencias de diseño hechas en HTML**: muestran el aspecto y el comportamiento que se buscan, no son código de producción para copiar. La tarea es **recrearlos en el entorno del repo** (Next.js + Tailwind 4 + `light-dark()` en `globals.css`), con sus patrones y componentes actuales (`components/ui/*`).

## Fidelity
**Alta fidelidad.** Colores, tipografía, radios, tamaños y copy son finales. Los nombres de ejemplo (Marta, Laura Martín) y las sesiones son datos ficticios.

---

## Plan de migración (orden recomendado)

1. **`app/globals.css`: cambiar valores y conservar nombres.** Los `--color-*` tienen unos 200 consumidores, así que no se renombran: solo cambian los valores (tabla de abajo). Las secciones de zonas, disciplinas, métricas, estados y `--data-bar` **no se tocan**.
2. **Fuente:** Geist → **Schibsted Grotesk** (400/500/600/700) vía `next/font/google`. Se quita la monoespaciada si se usa para cifras: las cifras de datos llevan `font-variant-numeric: tabular-nums` (ver Tipografía).
3. **Logo:** crear `components/brand/nexo-logo.tsx` (wordmark + símbolo) desde la geometría de abajo. Reemplazar el texto «Nexo» de:
   - `app/(auth)/layout.tsx` (línea ~25)
   - `app/alta/marco.tsx` (línea ~15)
   - cabecera de la app (pantalla Hoy)
   - El texto «Tu acceso a Nexo» de `app/auth/enlace/page.tsx` se queda como texto.
4. **Icono de app:** sustituir `public/icon.svg` por `assets/app-icon.svg`. Regenerar los PNG de manifest/apple-touch desde él. El color del tema y del splash pasa a `#121A26`.
5. **Iconos:** crear `components/ui/icon.tsx` con los paths de `assets/icons.json` y sustituir los equivalentes que haya (lucide u otros). Trazo 1.75, `stroke-linecap/linejoin: round`, `fill: none`, viewBox 24.
6. **Foco:** anillo de foco en latón en todos los controles (ver Componentes).
7. **Radios:** añadir `--radius-sheet: 20px` para hojas inferiores; el resto se queda igual.
8. Comprobar contraste en los dos temas. Los valores nuevos ya están medidos (ver tabla).

### Tabla de valores: `globals.css` actual → Nexo

| Token actual | Claro antes → **ahora** | Oscuro antes → **ahora** |
|---|---|---|
| `--color-bg` | #fafaf9 → **#F7F5F0** | #09090b → **#0B1018** |
| `--color-surface` | #ffffff → **#FFFFFF** | #18181b → **#121A26** |
| `--color-surface-2` | #f4f3f0 → **#EFECE5** | #27272a → **#1A2332** |
| `--color-border` | #e5e3de → **#E2DED5** | #3f3f46 → **#2A3442** |
| `--color-border-subtle` | #efeeea → **#ECE9E2** | #27272a → **#1E2836** |
| `--color-fg` | #1c1b19 → **#121A26** | #fafafa → **#F2EFE8** |
| `--color-fg-muted` | #57534e → **#3A4250** | #a1a1aa → **#C3C8D0** |
| `--color-fg-subtle` | #6b665f → **#5B6270** | #94949d → **#8E96A3** |
| `--color-brand` / `-text` | #1c1b19 → **#121A26** | #fafaf9 → **#F2EFE8** |
| `--color-brand-hover` | #3d3a36 → **#2A3442** | #e4e4e7 → **#D9D5CC** |
| `--color-brand-solid` | #1c1b19 → **#121A26** | #f4f4f5 → **#F2EFE8** |
| `--color-brand-solid-hover` | #3d3a36 → **#2A3442** | #d4d4d8 → **#D9D5CC** |
| `--color-brand-fg` | #ffffff → **#F7F5F0** | #18181b → **#121A26** |
| `--color-brand-soft` | rgb(28 27 25/.06) → **rgb(18 26 38/.06)** | rgb(250 250 249/.08) → **rgb(242 239 232/.08)** |

Tokens nuevos que hay que añadir:

```css
--color-laton: light-dark(#B08A4A, #C9A468);   /* firma: diagonal del logo y anillo de foco. NUNCA texto ni datos */
--color-laton-ink: #7D5F2C;                     /* latón cuando tiene que ser texto (5,4:1 sobre papel) */
--color-focus: light-dark(#B08A4A, #C9A468);
--radius-sheet: 20px;
```

Contraste medido: Noche sobre Papel 15,9:1 · fg-subtle #5B6270 sobre blanco 6,1:1 · fg-subtle oscuro #8E96A3 sobre #1A2332 5,3:1 · latón-ink sobre papel 5,4:1.

---

## Logotipo

**Concepto:** el símbolo es la N: dos trazos verticales (atleta y entrenador) atados por una diagonal que pasa **por encima**, con un corte a cada lado. Mide lo mismo que una mayúscula, se apoya en la línea base y completa la palabra con «exo».

**Geometría del símbolo (viewBox `0 0 64 64`):**
- Verticales: `M17 50V14M47 50V14`, stroke 9, linecap round, color tinta.
- Corte: máscara que resta la diagonal `M17 14L47 50` con stroke **15** (blanco = visible, negro = recorte).
- Diagonal: `M17 14L47 50`, stroke 9, linecap round, color latón.
- En el icono de app el stroke de trazos y diagonal es 8 (corte 15).

**Wordmark:** símbolo + «exo» en Schibsted Grotesk 700, `letter-spacing: -0.04em`, `line-height: 1`.
- El SVG del símbolo dentro del wordmark usa `viewBox="12 9.5 40 45"`, `height: .71em`, `width: .63em`, `vertical-align: baseline` y `margin-right: .03em`.
- Implementar como componente con `size` (font-size en px) y `tone`.

**Tonos:**
| tone | tinta | diagonal |
|---|---|---|
| dark (sobre claro) | #121A26 | #B08A4A |
| light (sobre Noche) | #F7F5F0 | #C9A468 |
| brass (sobre latón) | #121A26 | #F7F5F0 |
| monoDark / monoLight | #121A26 / #F7F5F0 | igual que la tinta |

**Reglas:**
- Área de respeto: la altura de la «e» alrededor.
- Mínimo: wordmark a 20 px de cuerpo; por debajo, solo el símbolo (mínimo 16 px).
- Nunca: separar símbolo y «exo», escribir «Nexo» en texto como logo, deformarlo, ni ponerlo sobre colores de zona o disciplina.

## Icono de app y splash
- **Icono:** fondo #121A26, radio 22,5 % del lado, símbolo al 60 % del lado, tono *light*. Variante papel (#F7F5F0 con símbolo *dark*) para el icono tintado.
- **Splash nativo/PWA:** fondo #121A26 y wordmark *light* centrado a 56 px. En web y enlace mágico, fondo #F7F5F0 y wordmark *dark*.
- **Animación (opcional), 600 ms, una vez:**
  1. Los dos trazos suben (stroke-dashoffset, 0–250 ms, ease-out).
  2. La diagonal latón cruza (200–450 ms).
  3. «exo» aparece con fade + 4 px de desplazamiento (350–600 ms).
  4. Con `prefers-reduced-motion`, sin animación.

## Tipografía
- Familia única: **Schibsted Grotesk** 400/500/600/700. Fallback `system-ui, sans-serif`.
- **Rampa** (se mantienen `--fs-1…8`): 11 · 12 · 13 · 14 · 16 · 20 · 24 · 28.
  - Display 40/56 solo para marca y marketing, nunca dentro de la app.
- Titulares (`fs-6` en adelante): peso 700. Tracking: fs-8 `-0.025em`, fs-7 `-0.02em`, fs-6 `-0.015em`. Cuerpo 400 con line-height 1.45–1.55.
- **Cifras:** `font-variant-numeric: tabular-nums` **solo** en datos (tiempos, ritmos, cifras clave, tablas, días del calendario). **No** globalmente: el tnum global abre huecos en comas y puntos.
- Campos de formulario siempre a 16 px (evita el zoom de iOS). Suelo de 11 px solo en pestañas y ejes de gráfica.

## Iconografía
- Retícula 24, stroke 1.75 (1.5 a 48 px; 2 en la pestaña activa), linecap/linejoin round, sin rellenos. Tamaños 16 (solo chips), 20 y 24.
- 21 iconos en `iconos.json`: hoy, calendario, coach, grupo (1-nov-2026, la pestaña de la sección social), analitica, ajustes, natacion, ciclismo, carrera, fuerza, pulso, potencia, tiempo, distancia, hecho, anadir, atras, cerrar, avisos, enviar, nexo.

## Espacio y forma
- Espaciado base 4: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 48 · 64.
- Radios: chip 4 · campo 6 · botón 8 · tarjeta 10 · hoja 20 (solo arriba) · píldora 999.
- Sin sombra en reposo (borde 1 px `--color-border`). Capa (hojas y menús): `0 8px 24px rgb(18 26 38 / .12)` + anillo 1 px de borde.
- Objetivo táctil mínimo 44 px (`--touch`).

## Componentes

**Botones**
- **Principal:** alto 48, padding-x 20, radio 8, fondo `--color-brand-solid`, texto `--color-brand-fg`, 16/600; hover `--color-brand-solid-hover`. Uno por pantalla.
- **Secundario:** fondo surface, borde 1 px border, texto fg; hover fondo bg.
- **Terciario:** fondo transparente, texto fg subrayado (offset 4 px); hover surface-2.
- **Destructivo:** como el secundario, con texto `--color-danger-text`; hover #FDF2F2.
- **Desactivado:** fondo surface-2, texto fg-subtle, `cursor: not-allowed`.
- **Icono:** 44×44, radio 8, borde 1 px.
- **Foco (todos los controles):** `outline: 2px solid var(--color-focus); outline-offset: 2px`.

**Campos y selección**
- **Campo:** alto 48, padding-x 14, radio 6, borde 1 px border, 16 px.
  - Foco: borde fg + `box-shadow: 0 0 0 3px rgb(176 138 74 / .35)`.
  - Error: borde #c30000 y mensaje debajo en 14 px `--color-danger-text`.
  - Etiqueta encima: 14/600, separada 6 px.
- **Control segmentado:** pista surface-2 con padding 3 y radio 8. Segmento de 40 de alto y radio 6; el activo lleva fondo surface + sombra `0 1px 2px rgb(18 26 38/.12)` y texto fg; el inactivo, texto fg-subtle. 15/600.
- **Selector RPE 1–10:** casillas de 44×44, radio 8. Activa: fondo Noche y texto Papel. Inactiva: borde border.

**Tarjeta de sesión** (surface, borde, radio 10, padding 18, gap 14)
1. Fila: icono de la disciplina 18 px en su color + nombre de la disciplina 14/600 en el mismo color + badge de estado a la derecha.
2. Título 20/700 (24 en Hoy), tracking -0.015em.
3. Meta 15 px fg-subtle, p. ej. «60 min · 11,2 km · 74 TSS».
4. **Perfil de zonas:** barras flex de 44–52 px de alto, gap 2, radio 2. El ancho es proporcional a la duración y el color sale de `--zone-zN`. Altura por zona: Z1 28 %, Z2 46 %, Z4 100 % (interpolar el resto).

**Nota del entrenador**
- Avatar circular de 36–40 px: fondo Noche, iniciales 13–14/700 en Papel.
- Nombre 14–15/700 + «tu entrenadora · hace 2 h» en fg-subtle.
- Texto 15–16, line-height 1.45–1.5.
- **Sin borde lateral de acento.**

**Cifra clave**
- Rejilla de 3 columnas con separadores de 1 px (gap 1 sobre fondo border), radio 10.
- Etiqueta 13 fg-subtle · valor 28/700 con tabular-nums · detalle 13 (en color de estado si aplica).

**Barra de pestañas**
- 5 items: Hoy, Calendario, Grupo (era «Coach» hasta el 1-nov-2026: el chat vive dentro, como vista «Entrenador»), Analítica, Ajustes.
- Icono 24 + etiqueta 11 px. Activa: tinta, peso 600 y stroke 2. Inactiva: fg-subtle, 500 y 1.75.
- Fondo surface, borde superior, padding inferior de safe-area. Sin pastillas ni color.

**Hoja inferior**
- Radio 20 solo arriba, asa de 36×4 en color border, título 20/700.
- Acciones: principal y secundaria a partes iguales, terciaria debajo.

**Chips**
- **Zona:** relleno sólido `--zone-zN`, texto `--zone-zN-fg`, radio 4, 13/700.
- **Estado:** píldora con fondo al 10–14 % del color, texto `--color-*-text`, punto de 6 px en el color sólido, 13/600.

**Chat del entrenador** (pantalla Coach)
- Mensajes propios: fondo Noche, texto Papel, radio `16 16 4 16`.
- Mensajes del entrenador: fondo surface con borde, radio `16 16 16 4`.
- Separadores de día: 13 px fg-subtle centrados.
- Sesión compartida: mini tarjeta con perfil de zonas de 32 px.
- Indicador de escritura: tres puntos de 6 px.
- Campo: píldora de 44 de alto sobre bg. Enviar: círculo Noche de 44 px.

## Pantallas (390 × 844, referencia en la sección 08 del documento)

- **Hoy**
  - Cabecera: wordmark de 22 px y campana a la derecha.
  - Fecha 15 fg-subtle + saludo 28/700.
  - Tira semanal de 7 días: hoy con fondo Noche, texto Papel y punto de color de la disciplina debajo.
  - Tarjeta de la sesión de hoy con botón principal «Ver la sesión».
  - Nota del entrenador.
  - Barra de pestañas.
- **Calendario**
  - «Semana 44» 28/700 + rango 15 fg-subtle, y segmentado Semana/Mes.
  - Tarjeta de volumen: barra apilada por disciplina con leyenda y «6:40 de 8:30 h».
  - Lista de días: día (11/600 + 18/700), cuadradito de disciplina + título 15/600, meta 14 y badge de estado. Fila de hoy en #FBFAF7.
- **Coach:** cabecera con avatar 44 + nombre 18/700 + «Tu entrenadora · responde en el día», hilo y campo de envío.
- **Hoy oscuro:** misma estructura con los tokens oscuros. El botón principal se invierte (fondo #F2EFE8, texto #121A26) y las disciplinas usan su variante oscura.

## State Management
Este paquete no añade estados nuevos de datos. Solo hay que tocar:
- Tema: el `data-theme` existente.
- Control segmentado (Semana/Mes).
- Selección de RPE.

## Assets
El paquete trae `nexo-symbol.svg`, `nexo-symbol-light.svg`, `app-icon.svg` (512, Noche), `app-icon-papel.svg` y `favicon.svg`; se recrean desde la geometría de arriba. El wordmark se compone en código (símbolo + «exo» en Schibsted Grotesk). Si hace falta un SVG estático, convertir el texto a contornos.

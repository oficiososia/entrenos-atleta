# Barrido de estilo de la app del atleta (21-dic-2026)

Estado de cada ruta de `app/(app)/` frente al estilo iPhone de Tritones:

- cabecera de marca (`.cabecera-marca`);
- tarjetas con sombra en capas (`.tarjeta` / `.vidrio`);
- segmentados coloreados (`SelectorSegmentado`);
- chips de deporte, zona y estado;
- cifras en Barlow (`.cifra`, tabular);
- listas agrupadas y densidad compacta.

Reglas que mandan:

- los tokens de la marca (`marcas/`, `app/globals.css`);
- `docs/rediseno-efectos.md`. El desenfoque solo va en lo fijo; las tarjetas son opacas.

Si una skill propone otra cosa, ganan los tokens y se apunta aquí.

**Estados:**

- **Hecha**: tiene todas las piezas.
- **A medias**: tiene tarjetas y algunas piezas, pero no la cabecera de marca, o le faltan cifras o chips.
- **Pendiente**: aún va con la cabecera del cielo de Amanecer y sin las piezas.

## Navegación en subpantallas

La barra de pestañas (iPhone) y la barra lateral (escritorio) las monta `app/(app)/layout.tsx` → `AppShellWrapper` para TODAS las rutas del grupo. Ninguna ruta las quita.

Lo que fallaba era el resalte en el móvil: `/rutas` y `/preparar-carrera` no encendían ninguna pestaña. Desde el commit 0b22707 cuelgan de Ajustes, igual que Zonas u Objetivos.

Aún sin pestaña encendida en el móvil (decisión de producto, sin tocar):

- `/tiempo` (se abre desde Hoy);
- `/fuerza/[id]` (desde Hoy o el calendario).

## Estado por ruta

| Ruta | Estado | Qué tiene / qué falta |
|---|---|---|
| `/` (Hoy) | A medias | Cabecera propia (`cabecera-de-hoy`), tarjetas, cifras. **No se toca aquí**: otra sesión trabaja en Hoy («Dónde hacerlo»). |
| `/analitica` | Hecha | Cabecera de marca con las cifras de carga, segmentados, tarjetas, Barlow. |
| `/ajustes` y sus subpantallas (`disponibilidad`, `tiempo`, `privacidad`, `mejora`, `borrar-cuenta`) | Hecha | Cabecera de marca desde 6bc00f3 (`CabeceraDeAjustes`), listas agrupadas en vidrio, Interruptor iOS (d0e4dab). |
| `/zonas` | Hecha | Cabecera de marca (6bc00f3), la pastilla «Los fija tu entrenador» translúcida, «Fijado el … por tu entrenador» (88b3a72). |
| `/integraciones` | Hecha | Cabecera de marca (6bc00f3); el aviso de Garmin con `AvisoEnLinea` (afc14c4). |
| `/ayuda` | Hecha | Cabecera de marca (6bc00f3). |
| `/calendario` | A medias | Segmentado de vista, tarjetas, previsualización de fuerza en las filas (c308af7). Falta: cabecera de marca y cifras en Barlow (totales de la semana). |
| `/calendario/dia/[date]` | A medias | Tarjetas, sin duplicados (8475edd). Falta: cabecera de marca. Pendiente aparte: el perfil de zonas sale dos veces (en el héroe y en la previsualización). |
| `/actividades`, `/actividades/[id]` | A medias | Tarjetas, segmentado, cifras clave. Falta: cabecera de marca. |
| `/objetivos` | A medias | Tarjetas, cifras. Falta: cabecera de marca. El `Select` nuevo ya está en su formulario. |
| `/donde-entrenar` | A medias | Segmentado, tarjetas. Falta: cabecera de marca. |
| `/grupo`, `/grupo/chat`, `/coach` | A medias | Cabecera propia del grupo y tarjetas. Falta: cifras en Barlow y cabecera de marca en el chat. |
| `/rutas` y subrutas (`[id]`, `nueva`, `trazar`, `comparar`, `segmentos…`) | A medias | Tarjetas, cifras. `Select` compacto en «Comparar pasos» (d0e4dab). Falta: cabecera de marca. |
| `/tiempo/[fecha]`, `/tiempo/comparar/[fecha]` | Pendiente | Su propio cielo meteorológico (`meteo/cielo`). Hay que decidir si lleva cabecera de marca o se queda con el cielo, que ya es su «marca». |
| `/preparar-carrera`, `/preparar-carrera/nuevo` | Pendiente | Tarjetas. Falta: cabecera de marca, chips y cifras. |
| `/fuerza/[id]` | A medias | Pantalla completa de entreno guiado. Avisos con `AvisoEnLinea` (afc14c4). No lleva cabecera de marca a propósito: es un modo de foco. |

## Piezas comunes nuevas de esta ronda

- `components/ui/avisos.tsx` + `avisos.module.css`: los avisos pasajeros estilo iOS.
- `components/ui/aviso-en-linea.tsx`: el aviso dentro de la pantalla, con la misma gramática.
- `components/ui/select.tsx` + `select.module.css`:
  - el desplegable estilo iOS, con tamaño `compacto`;
  - con ratón, el menú con desenfoque y check donde hay `appearance: base-select`;
  - en el móvil, la ruleta nativa.
- `components/ui/interruptor.tsx`: el carril del interruptor iOS.

## Cómo seguir

Una pantalla por commit. Cada una pasa a la cabecera de marca:

- la de Ajustes, si es una lista;
- la de Analítica, si lleva cifras arriba.

Las cifras van con `.cifra`, y la revisión se hace con `design:design-critique`.

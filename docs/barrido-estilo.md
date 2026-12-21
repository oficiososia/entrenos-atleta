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

Resalte en el móvil:

- `/rutas` y `/preparar-carrera` encienden Ajustes (0b22707);
- `/tiempo` y `/fuerza` encienden Hoy (1287fba, decidido el 21-dic).

## Estado por ruta

Todas pasan a la cabecera de marca. El marco es el mismo, pero cada pantalla conserva sus piezas (titular, flechas, «‹ volver»).

| Ruta | Estado | Commit | Notas |
|---|---|---|---|
| `/` (Hoy) | A medias | — | **No se toca aquí**: otra sesión trabaja en Hoy. |
| `/analitica` | Hecha | — | Ya la tenía (estilo iPhone, 20-dic). |
| `/ajustes` y subpantallas, `/zonas`, `/integraciones`, `/ayuda` | Hecha | 6bc00f3 | Vía `CabeceraDeAjustes`. |
| `/actividades` | Hecha | 65f637e | Los botones Traer ahora / Volver a emparejar van dentro. |
| `/objetivos` | Hecha | 835dc3c | Con su esqueleto. |
| `/donde-entrenar` | Hecha | 0728d24 | El segmentado, debajo de la cabecera. |
| `/grupo` | Hecha | 735e678 | `CabeceraDelGrupo`, también en su esqueleto. |
| `/rutas` y subrutas | Hecha | c8d6b51 | Siete cabeceras con una clase común. |
| `/preparar-carrera` | Hecha | c34d56f | En `nuevo` el título va en la tarjeta: allí no hay cabecera. |
| `/tiempo/[fecha]` | Hecha | fbbeb4e | Sin sitios guardados, cabecera de marca. Con sitios, el cielo del tiempo hace de cabecera (como el Tiempo de iOS). |
| `/calendario` | Hecha (mínimo) | 4d88ae7 | Solo el marco: el titular y las flechas no cambian (la rama donde-hacerlo toca el calendario). |
| `/calendario/dia/[date]` | Hecha (mínimo) | bbde83b, a0d1d97 | Solo el marco del titular, también en su esqueleto. |
| `/actividades/[id]` | A medias | — | Héroe en tarjeta, sin cabecera de marca a propósito: el titular es la actividad. |
| `/fuerza/[id]` | A medias | afc14c4 | Modo de foco, sin cabecera. |
| `/coach`, `/grupo/chat` | A medias | — | Pantallas de chat a toda altura: la cabecera de marca les quitaría sitio al hilo. |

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

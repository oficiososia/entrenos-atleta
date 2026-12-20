# Kits de marca

La app es la misma para todos los clubes; lo que cambia es el **kit de marca**:
paleta, logo, iconos de la app instalada y tipografía. El nombre de la app
(«Nexo») no es del kit.

**Un despliegue = una marca.** Se elige al compilar:

```
NEXT_PUBLIC_MARCA=tritones-rioja   # sin la variable: nexo
```

En Vercel, un proyecto por club con esa variable puesta (y su dominio). Un id
que no existe tumba el build (`next.config.ts`).

## Qué hay en cada kit

| Pieza | Dónde | Quién la usa |
|---|---|---|
| Colores, iconos, fuente, splash | `marcas/<id>/kit.ts` (`KitDeMarca`, ver `tipos.ts`) | layout, manifiesto, service worker, `next.config.ts` |
| Logo y símbolo | `marcas/<id>/logo.tsx`, registrado en `logos.tsx` | `components/brand/logo-de-marca.tsx` |
| Ficheros de letra | `marcas/<id>/fuentes/` + `@font-face` en `fuentes.css` | `kit.fuente.pila` |
| Iconos PWA | `public/marcas/<id>/` | `kit.iconos` |

### Cómo llega el color a la interfaz

`app/globals.css` tiene un bloque **KIT DE MARCA** con ~20 primitivas
`--marca-*` (tinta, papel, acento, secundario, cielo…) con los valores de Nexo.
Todos los tokens de marca (`--color-brand*`, `--color-laton`, `--oro`,
`--cielo`, `--vidrio*`, `--color-coach*`, superficies oscuras) salen de ellas.

El layout pone `<html data-marca="<id>">` y un `<style>` con
`:root[data-marca="<id>"] { --marca-…: … }` generado desde `kit.ts`, que gana
al `:root` por especificidad. **El kit es la única fuente**: no hay CSS por marca.

Lo que **no** es de la marca no pasa por aquí: zonas, disciplinas, métricas y
estados significan lo mismo en todos los clubes.

## Crear una marca nueva

1. `marcas/<id>/kit.ts` copiando el de Tritones Rioja; rellena `colores`.
   - `acentoTexto` y `secundario.claro` se usan como **texto**: ≥ 4,5:1 sobre `papel`.
   - `cielo.claro[0]` lleva encima texto en `tinta`: que se lea.
2. Regístralo en `marcas/index.ts` (`MARCAS`).
3. Logo: `marcas/<id>/logo.tsx` con `Logo` y `Simbolo` (mismas props que los de
   Nexo; los tonos significan lo mismo) y regístralo en `marcas/logos.tsx`.
4. Iconos: deja su símbolo en `public/marcas/<id>/` y genera el resto:
   ```
   node scripts/iconos-de-marca.mjs <id> public/marcas/<id>/simbolo.png "#tinta"
   ```
5. Letra (opcional): woff2 en `marcas/<id>/fuentes/`, `@font-face` en
   `marcas/fuentes.css` y la familia en `kit.fuente.pila`.
6. `npx vitest run marcas` y `NEXT_PUBLIC_MARCA=<id> npm run build`.

## Pendiente

- Pantallas de arranque de iOS (`kit.arranque`) solo las tiene Nexo.
- `public/offline.html` es estático y sigue con los colores de Nexo.
- Las marcas que no son Nexo precargan igualmente Schibsted Grotesk
  (`next/font` no admite opciones dinámicas); no se usa, solo se descarga.

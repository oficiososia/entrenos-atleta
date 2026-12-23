# Quitar «Mandar una mejora» (TEMPORAL)

Todo lo de la sección vive aislado. Para quitarla, en UN commit:

## Borrar
- `app/(app)/ajustes/mejora/` (page.tsx, actions.ts)
- `components/sugerencias/` (formulario-de-mejora.tsx, mis-mejoras.tsx)
- `lib/sugerencias/` (sugerencias.ts, sugerencias.test.ts, sugerencias-queries.ts)
- este fichero (`QUITAR-SUGERENCIAS.md`)

## Quitar líneas (marcadas «TEMPORAL»)
- `app/(app)/ajustes/(inicio)/page.tsx`: la fila `<FilaDeAjustes href="/ajustes/mejora" …>` (y su comentario) y `Lightbulb` del import de lucide.
- `app/(app)/error.tsx`: el `<Link>` «Contar qué ha pasado», `const ruta = usePathname()` (y su comentario) y los imports de `Link` y `usePathname`.
- `lib/rgpd/mis-datos.ts`: la sección `mejoras_enviadas` (`nexo_sugerencias`) de `SECCIONES_DE_MIS_DATOS` (y su comentario).

Comprobar: `git grep -n -i "sugerencia\|mejora_\|/ajustes/mejora\|nexo_sugerencias"` sin resultados.

## Después (base de datos)
Desplegar Nexo y la app del entrenador sin la sección, y LUEGO pegar
`entrenos-online/docs/entregables/aplicar-en-supabase/10-sugerencias-QUITAR.sql`
(borra la tabla y sus sugerencias; exportarlas antes si se quieren guardar).
La app del entrenador tiene su propio `QUITAR-SUGERENCIAS.md`.

# Pendientes de la app del atleta

Lo que está decidido pero sin hacer, o hecho a medias a propósito. Cada punto
dice dónde está el código y qué falta. Se actualiza al cerrar cada cosa.

## Tutorial que recorre la app (APAGADO hasta terminarlo)

- **Qué hay:** una bienvenida de cuatro pantallas (`components/bienvenida/`),
  con la marca de «ya visto» en `localStorage` y la fila «Ver el tutorial» en
  Ajustes. Funciona, pero está **apagada** con `TUTORIAL_ACTIVO = false`
  (`components/bienvenida/tutorial-estado.ts`): ni sale al entrar ni se ve la
  fila, y los avisos de «Hoy» no la esperan.
- **Qué se quiere (dueño, 25-oct):** un tutorial que **navegue por todas las
  pantallas** (Hoy, Calendario, Analítica, Coach, Perfil y lo que cuelga de
  él), señalando en cada una lo que hay, y que **se vaya ampliando conforme se
  programa** cada parte nueva.
- **Para encenderlo:** rehacerlo como recorrido guiado sobre las pantallas
  reales, subir la clave `CLAVE_TUTORIAL_VISTO` a `:v2` (para que lo vean
  también quienes vieron el borrador) y poner `TUTORIAL_ACTIVO = true`.

## «Dónde entrenar»: Tramos e Instalaciones unificados

- **Qué se quiere:** una sola sección con «Al aire libre» (tramos para series y
  rutas) e «Interior» (piscinas, pistas, gimnasios), y un buscador libre: el
  atleta escribe «6x1000 en llano» y la app le propone los tramos más cercanos,
  **en cualquier ciudad**.
- **Hoy:** `app/(app)/tramos/` e `app/(app)/instalaciones/` por separado. Los
  tramos solo están precalculados para Madrid centro
  (`lib/rutas/osm/__zonas__/madrid-centro.json`): Overpass en vivo tarda
  30-80 s o da 504 (medido, ver `lib/rutas/osm/zonas.ts`).
- **Plan propuesto:** calcular cada zona la primera vez que se pide, en segundo
  plano, y guardarla (aviso push cuando esté); precalentar por la noche las
  zonas donde empiezan sus actividades. Evolución: precalcular España entera
  desde el extracto de OSM de Geofabrik en PostGIS.
- **Decisiones pendientes del dueño:** crear la tabla nueva en el Supabase de
  producción (compartido con la app del entrenador) y empezar solo por España
  (el desnivel sale del MDT05 del IGN, que solo cubre España).
- **Intérprete del buscador:** reglas sin IA primero y Claude de respaldo
  cuando no entiendan la frase; hace falta `ANTHROPIC_API_KEY` en Vercel.

## Rediseño: retoques propuestos sin aplicar

- Quitar la sombra que conserva la hoja inferior (`components/ui/sheet.module.css`),
  coherente con «sin sombras».
- Al cerrar un aviso emergente de «Hoy» que salió solo, el foco vuelve al
  principio de la página: llevarlo a un sitio con sentido.
- Nombre comercial de la app: pendiente de elegir (hoy «Entrenos» en el login,
  el manifiesto y los avisos).

## A comprobar

- Curva de potencia (MMP) con .FIT de «grabación inteligente»: el ritmo tenía
  el fallo de contar cada muestra como 1 s (arreglado el 25-oct en
  `lib/actividades/mejores-marcas.ts`); `mmpDeVatios` podría tener el mismo.

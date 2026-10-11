# Migraciones: la fuente de verdad es `entrenos-online`

Este directorio es **histórico y de solo lectura**. La base Supabase
(`nlxoxzvtykvjuzbwkubs`) es compartida por las dos apps y sus migraciones viven
en un único sitio: `entrenos-online/supabase/migrations/`. Las migraciones
nuevas, también las que solo sirven a la app del atleta, se escriben allí.

Estado de estos ficheros (2026-10-11): **los 21 viven ya en `entrenos-online`**.

- **Copiados con su versión registrada** (7):
  `20260731155608`, `20260802192326`, `20260815073201`, `20260815073231`,
  `20260815110317`, `20260815113142`, `20260815162220`.
- **Idénticos en los dos repos desde siempre** (2): `20260603120000`,
  `20260603130000`.
- **Copiados byte a byte el 2026-10-11, aplicados fuera del registro** (12):
  `20260529120000` … `20260602120000`, `20260809140000`, `20260809150000` con
  su mismo nombre, y **`20260809120000_push_subscriptions` renombrada allí a
  `20260809120001_push_subscriptions`**, porque `20260809120000` es
  `zone_distribution_manual_override` del entrenador. Sus efectos están en la
  base (comprobado con SELECT); su alta en `schema_migrations` se hace desde
  `entrenos-online`, no desde aquí. En la base faltan dos comentarios que estos
  ficheros declaran (el de la tabla `push_subscriptions` y el de la policy
  `profiles_coach_visible_to_athlete`); lo demás coincide.

No se borra nada de aquí para no perder la historia de este repo; no añadir
ficheros nuevos.

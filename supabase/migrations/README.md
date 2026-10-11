# Migraciones: la fuente de verdad es `entrenos-online`

Este directorio es **histórico y de solo lectura**. La base Supabase
(`nlxoxzvtykvjuzbwkubs`) es compartida por las dos apps y sus migraciones viven
en un único sitio: `entrenos-online/supabase/migrations/`. Las migraciones
nuevas, también las que solo sirven a la app del atleta, se escriben allí.

Estado de estos ficheros (2026-10-11):

- **Ya copiados a `entrenos-online`** con su versión registrada (7):
  `20260731155608`, `20260802192326`, `20260815073201`, `20260815073231`,
  `20260815110317`, `20260815113142`, `20260815162220`.
- **Idénticos en los dos repos** (2): `20260603120000`, `20260603130000`.
- **Solo aquí y fuera del registro de la base** (12): `20260529120000` …
  `20260602120000`, `20260809120000_push_subscriptions`, `20260809140000`,
  `20260809150000`. Sus efectos están en la base, pero `schema_migrations` no
  los tiene. Ojo: `20260809120000` choca con
  `20260809120000_zone_distribution_manual_override` del entrenador; si se
  consolidan, `push_subscriptions` entra como `20260809120001`.

No se borra nada de aquí para no perder la historia de este repo; no añadir
ficheros nuevos.

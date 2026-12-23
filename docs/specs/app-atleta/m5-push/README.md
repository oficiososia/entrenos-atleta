# M5 — Avisos push (lado atleta)

Maquinaria de notificaciones push para la PWA del atleta. Un aviso llega al
dispositivo cuando el entrenador asigna o cambia un entreno.

## Qué YA está construido (esta entrega)

Todo lo que **no** necesita claves VAPID, base de datos ni cron:

| Pieza | Fichero |
|---|---|
| Handlers `push` + `notificationclick` en el SW | `lib/pwa/service-worker.ts` (servido en `/sw.js`) |
| Registro del SW (gate de producción, fuente única) | `components/pwa/actualizador.tsx` + `lib/push/browser.ts` |
| Núcleo isomórfico (VAPID key, base64url, serialize) | `lib/push/subscription.ts` (+ `.test.ts`) |
| Helpers de navegador (soporte, alta/baja, permiso) | `lib/push/browser.ts` |
| Server actions de persistencia (fallo suave) | `lib/push/actions.ts` |
| Componente opt-in "Activar avisos de entrenos" | `components/notifications/notification-opt-in.tsx` |
| Página que lo alberga | `app/(app)/ajustes/(inicio)/page.tsx` (`/ajustes`) |
| Borrador de migración | `docs/specs/app-atleta/m5-push/push_subscriptions.draft.sql` |

Sin configurar nada, el opt-in muestra **"Avisos no disponibles todavía"** y las
server actions devuelven `reason: "not_configured"` sin reventar. La feature está
lista para **encenderse** con los pasos de abajo.

## Contrato del payload push

El SW (`lib/pwa/service-worker.ts` (servido en `/sw.js`)) espera un cuerpo JSON. El sender (paso 5) debe mandar:

```json
{ "title": "Entreno de hoy", "body": "Series 5×1000 asignadas", "url": "/calendario/dia/2026-07-23", "tag": "workout-2026-07-23" }
```

- `title` (obligatorio para que se lea bien; si falta → "Entrenos")
- `body`  texto del aviso
- `url`   ruta a abrir al pulsar (por defecto `/`)
- `tag`   opcional; agrupa/colapsa avisos del mismo tipo
- `icon` / `badge` opcionales (por defecto `/icon.svg`)

## Pasos para ENCENDER

### 1. Generar las claves VAPID

```bash
npx web-push generate-vapid-keys
```

Devuelve una `Public Key` y una `Private Key`. (Aquí `web-push` se usa solo
como CLI puntual; **no** hace falta añadirlo como dependencia todavía — eso es
el paso 5.)

### 2. Poner las variables de entorno

En `.env.local` (y en Vercel, para prod):

```bash
# Pública: se expone al navegador (aplica applicationServerKey en el alta).
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<public key>
# Privada: SOLO server-side, la usa el sender para firmar. NUNCA al cliente.
VAPID_PRIVATE_KEY=<private key>
# Sujeto VAPID: mailto: o URL de contacto del proyecto.
VAPID_SUBJECT=mailto:tu-email@ejemplo.com
```

Con solo `NEXT_PUBLIC_VAPID_PUBLIC_KEY` presente, el opt-in ya pasa de "no
disponible" a permitir la suscripción. (Recuerda: el SW solo se registra en
build de producción — `npm run build && npm start` — no en `next dev`.)

### 3. Aplicar la migración

Revisa `push_subscriptions.draft.sql`, cópialo a
`supabase/migrations/<timestamp>_push_subscriptions.sql` y aplícalo con una
sesión Supabase autenticada (CLI `supabase db push` o el MCP). Crea la tabla,
las policies RLS y las RPC `athlete_upsert_push_subscription` /
`athlete_delete_push_subscription` que las server actions ya invocan.

### 4. (Opcional) Regenerar los tipos

```bash
supabase gen types typescript --linked > lib/database.types.ts
```

Al hacerlo, borra los casts `PushRpcClient` de `lib/push/actions.ts` (marcados
con `TODO(m5-push)`) y llama a `supabase.rpc(...)` con el tipo ya conocido.

### 5. Construir el SENDER (paso diferido — cron + web-push)

Este es el único trozo que queda por escribir. Cuando toque:

1. Añade la dependencia: `npm i web-push`.
2. Crea un endpoint/tarea (p.ej. una Route Handler protegida + Vercel Cron, o
   una Edge Function) que:
   - lea `push_subscriptions` con la **service_role key** (bypassa RLS),
   - para cada fila haga `webpush.sendNotification(sub, JSON.stringify(payload))`
     con `webpush.setVapidDetails(VAPID_SUBJECT, publicKey, VAPID_PRIVATE_KEY)`,
   - y **borre** la fila si el push service responde `404`/`410` (endpoint
     caducado), para no acumular suscripciones muertas.
3. Dispáralo desde el evento de dominio que corresponda (entreno asignado o
   modificado por el entrenador).

> El disparo del sender pertenece a la lógica de dominio del entrenador, no a
> esta app "solo lectura": el atleta únicamente **recibe**. Coordina con el repo
> coach (`entrenos-online`) dónde vive el trigger.

## Verificación rápida (una vez encendido, en build de prod)

1. `npm run build && npm start`, entra en `/ajustes`.
2. "Activar avisos de entrenos" → acepta el permiso del navegador.
3. Comprueba que aparece una fila en `push_subscriptions`.
4. Manda un push de prueba con `web-push` a ese endpoint y confirma que la
   notificación se pinta y que al pulsarla abre/enfoca la `url`.

## Pendiente (no incluido aquí)

- Enlace en la navegación a `/ajustes` (`components/layout/nav-config.ts`).
- Añadir las 3 vars VAPID a `.env.example`.
- El sender (paso 5) y su trigger de dominio.

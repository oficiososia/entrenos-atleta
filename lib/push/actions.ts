"use server";

import { z } from "zod";

import { getCurrentAthlete } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { PushSubscriptionPayload } from "./subscription";

/**
 * Persistencia de suscripciones push del atleta (server action).
 *
 * ⚠️ La tabla `push_subscriptions` y las RPC `athlete_upsert_push_subscription`
 * / `athlete_delete_push_subscription` TODAVÍA NO EXISTEN en la BD. El borrador
 * de migración está en
 * `docs/specs/app-atleta/m5-push/push_subscriptions.draft.sql` (a propósito
 * FUERA de `supabase/migrations` para que nadie lo aplique por error).
 *
 * Hasta que se aplique, estas acciones COMPILAN y FALLAN CON GRACIA: detectan
 * el "relation/function does not exist" y devuelven `reason: "not_configured"`
 * en vez de reventar, para que la UI muestre un aviso honesto ("pendiente de
 * activar") sin fingir éxito.
 *
 * TODO(m5-push): al aplicar la migración y regenerar `lib/database.types.ts`,
 * borrar los casts `PushRpcClient` y usar `supabase.rpc` tipado directamente.
 */

export type SavePushResult =
  | { ok: true }
  | {
      ok: false;
      reason: "unauthenticated" | "invalid" | "not_configured" | "error";
      message: string;
    };

export type DeletePushResult =
  | { ok: true }
  | {
      ok: false;
      reason: "unauthenticated" | "invalid" | "not_configured" | "error";
      message: string;
    };

/** Validación defensiva del payload que llega del cliente. */
const PayloadSchema = z.object({
  endpoint: z.string().url().max(2048),
  p256dh: z.string().min(1).max(512),
  auth: z.string().min(1).max(512),
});

/**
 * Argumentos de las RPC nuevas (aún sin tipar en `database.types.ts`, igual que
 * `athlete_propose_threshold` en `app/(app)/zonas/actions.ts`).
 */
interface UpsertPushArgs {
  p_athlete_id: string;
  p_endpoint: string;
  p_p256dh: string;
  p_auth: string;
}
interface DeletePushArgs {
  p_athlete_id: string;
  p_endpoint: string;
}
type RpcError = { message: string; code?: string } | null;
type PushRpcClient = {
  rpc: (
    fn: "athlete_upsert_push_subscription" | "athlete_delete_push_subscription",
    args: UpsertPushArgs | DeletePushArgs,
  ) => PromiseLike<{ error: RpcError }>;
};

/**
 * ¿El error es "la tabla/función todavía no existe"? Cubre tanto el código de
 * Postgres (undefined_table / undefined_function) como los de PostgREST cuando
 * no encuentra el objeto en su cache de esquema.
 */
function isNotConfigured(error: NonNullable<RpcError>): boolean {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  return (
    code === "42P01" || // undefined_table
    code === "42883" || // undefined_function
    code === "PGRST202" || // PostgREST: función no encontrada en el cache de esquema
    code === "PGRST205" || // PostgREST: tabla no encontrada en el cache de esquema
    message.includes("does not exist") ||
    message.includes("could not find") ||
    message.includes("schema cache")
  );
}

/**
 * Guarda (upsert por endpoint) la suscripción push del atleta autenticado.
 * Nunca lanza: cualquier fallo vuelve como `{ ok: false, reason, message }`.
 */
export async function savePushSubscription(
  payload: PushSubscriptionPayload,
): Promise<SavePushResult> {
  const athlete = await getCurrentAthlete();
  if (!athlete) {
    return {
      ok: false,
      reason: "unauthenticated",
      message: "Tu sesión ha caducado. Vuelve a entrar para activar los avisos.",
    };
  }

  const parsed = PayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "invalid",
      message: "La suscripción recibida no es válida.",
    };
  }

  try {
    const supabase = (await createClient()) as unknown as PushRpcClient;
    const { error } = await supabase.rpc("athlete_upsert_push_subscription", {
      p_athlete_id: athlete.id,
      p_endpoint: parsed.data.endpoint,
      p_p256dh: parsed.data.p256dh,
      p_auth: parsed.data.auth,
    });

    if (error) {
      if (isNotConfigured(error)) {
        console.warn(
          "[push.save] tabla/RPC push_subscriptions aún no aplicada — ver docs/specs/app-atleta/m5-push/",
          error.message,
        );
        return {
          ok: false,
          reason: "not_configured",
          message:
            "Los avisos todavía no están activados en el servidor. Se guardarán en cuanto el equipo los habilite.",
        };
      }
      console.error("[push.save] rpc", error.message);
      return {
        ok: false,
        reason: "error",
        message: "No se pudo guardar la suscripción. Inténtalo más tarde.",
      };
    }

    return { ok: true };
  } catch (err) {
    console.error("[push.save] excepción inesperada", err);
    return {
      ok: false,
      reason: "error",
      message: "No se pudo guardar la suscripción. Inténtalo más tarde.",
    };
  }
}

/**
 * Borra la suscripción push del atleta autenticado por su `endpoint`.
 * Mismo contrato de fallo suave que `savePushSubscription`.
 */
export async function deletePushSubscription(
  endpoint: string,
): Promise<DeletePushResult> {
  const athlete = await getCurrentAthlete();
  if (!athlete) {
    return {
      ok: false,
      reason: "unauthenticated",
      message: "Tu sesión ha caducado.",
    };
  }

  const parsed = z.string().url().max(2048).safeParse(endpoint);
  if (!parsed.success) {
    return { ok: false, reason: "invalid", message: "Endpoint no válido." };
  }

  try {
    const supabase = (await createClient()) as unknown as PushRpcClient;
    const { error } = await supabase.rpc("athlete_delete_push_subscription", {
      p_athlete_id: athlete.id,
      p_endpoint: parsed.data,
    });

    if (error) {
      if (isNotConfigured(error)) {
        console.warn(
          "[push.delete] tabla/RPC push_subscriptions aún no aplicada — ver docs/specs/app-atleta/m5-push/",
          error.message,
        );
        // Nada que borrar todavía: para el usuario la baja es efectiva (se
        // canceló en el navegador), así que no lo tratamos como error duro.
        return { ok: true };
      }
      console.error("[push.delete] rpc", error.message);
      return {
        ok: false,
        reason: "error",
        message: "No se pudo eliminar la suscripción.",
      };
    }

    return { ok: true };
  } catch (err) {
    console.error("[push.delete] excepción inesperada", err);
    return {
      ok: false,
      reason: "error",
      message: "No se pudo eliminar la suscripción.",
    };
  }
}

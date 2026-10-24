import "server-only";

/**
 * MANDAR EL CORREO DE ACCESO a un atleta recién verificado (la decisión y por
 * qué al verificar, en `./acceso.ts`). Lee la ficha y su alta con la SESIÓN DEL
 * ENTRENADOR (la RLS solo le deja ver lo suyo) y, si `decidirAcceso` lo
 * permite, invita con el cliente de administración: Auth crea el usuario y
 * `handle_new_user` lo enlaza a la ficha por el correo en el mismo INSERT.
 *
 * Recibe los dos clientes para poder probarlo sin red. Lo llama
 * `app/api/altas/acceso/route.ts`.
 */

import { decidirAcceso, desenlaceDeLaInvitacion, type AltaParaAcceso, type Desenlace, type FichaParaAcceso } from "./acceso";

type Resp<T> = PromiseLike<{ data: T | null; error: { message?: string } | null }>;

/** Lo mínimo del cliente con la sesión del entrenador. */
export interface ClienteSesion {
  from(tabla: string): {
    select(columnas: string): {
      eq(col: string, v: string): {
        maybeSingle(): Resp<unknown>;
        eq(col: string, v: string): {
          order(col: string, o: { ascending: boolean }): { limit(n: number): Resp<unknown[]> };
        };
      };
    };
  };
}

/** Lo mínimo del cliente de administración. */
export interface ClienteAdmin {
  auth: {
    admin: {
      inviteUserByEmail(
        email: string,
        opciones: { redirectTo: string },
      ): PromiseLike<{ error: { code?: string; status?: number; message?: string } | null }>;
    };
  };
}

export async function enviarAcceso(e: {
  sesion: ClienteSesion;
  admin: ClienteAdmin | null;
  coachId: string;
  athleteId: string;
  emailConfirmado: string;
  redirectTo: string;
}): Promise<Desenlace> {
  const { data: ficha, error: fErr } = await e.sesion
    .from("athletes")
    .select("id, coach_id, email, user_id")
    .eq("id", e.athleteId)
    .maybeSingle();
  if (fErr) return { estado: "no_enviado", motivo: "fallo" };

  const { data: altas, error: aErr } = await e.sesion
    .from("altas_pendientes")
    .select("coach_id, estado, athlete_id, consentimiento_salud_en, alta_invitaciones(coach_id, tipo, athlete_id, caduca_en, revocada_en)")
    .eq("athlete_id", e.athleteId)
    .eq("estado", "creado")
    .order("resuelta_en", { ascending: false })
    .limit(1);
  if (aErr) return { estado: "no_enviado", motivo: "fallo" };

  const decision = decidirAcceso({
    coachId: e.coachId,
    emailConfirmado: e.emailConfirmado,
    ficha: (ficha as FichaParaAcceso | null) ?? null,
    alta: altaDe(altas?.[0]),
  });
  if (!decision.invitar) {
    return decision.motivo === "ya_tiene_cuenta" ? { estado: "ya_tiene_cuenta" } : { estado: "no_enviado", motivo: decision.motivo };
  }
  if (!e.admin) return { estado: "no_enviado", motivo: "sin_clave" };

  const { error } = await e.admin.auth.admin.inviteUserByEmail(decision.email, { redirectTo: e.redirectTo });
  if (error) console.error("[enviarAcceso]", error.code ?? error.status, error.message);
  return desenlaceDeLaInvitacion(decision.email, error);
}

function altaDe(fila: unknown): AltaParaAcceso | null {
  if (!fila || typeof fila !== "object") return null;
  const f = fila as Record<string, unknown> & { alta_invitaciones?: unknown };
  const crudo = f.alta_invitaciones;
  const inv = (Array.isArray(crudo) ? crudo[0] : crudo) as AltaParaAcceso["invitacion"] | undefined;
  return {
    coach_id: String(f.coach_id ?? ""),
    estado: String(f.estado ?? ""),
    athlete_id: (f.athlete_id as string | null) ?? null,
    consentimiento_salud_en: String(f.consentimiento_salud_en ?? ""),
    invitacion: inv ?? null,
  };
}

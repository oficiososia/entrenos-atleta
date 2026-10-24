/**
 * LA CUENTA DEL ATLETA, POR INVITACIÓN (24-oct-2026). El alta pública de
 * Supabase Auth está cerrada: el atleta ya no crea su cuenta, se la crea el
 * servidor con la API de administración cuando su entrenador VERIFICA el alta
 * («Crear atleta» o «Completar ficha» en la app del entrenador). Le llega un
 * correo para poner su contraseña (`/auth/confirm` → `/poner-contrasena`).
 *
 * Por qué al verificar y no al enviar el cuestionario: antes de verificar no
 * hay ficha en `athletes` a la que enlazar la cuenta (`handle_new_user` enlaza
 * por email SOLO al crear el usuario de Auth), el entrenador puede corregir el
 * correo al crear, puede descartar el alta, y un enlace de grupo vale para
 * muchos envíos: invitar al enviar dejaría cuentas sueltas y abriría el envío
 * de correos a cualquier dirección.
 *
 * PURO: decide si se invita y traduce la respuesta de Auth. Lo usa
 * `lib/altas/acceso-servidor.ts`.
 */

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizarEmail = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();

/** La ficha, leída con la sesión del entrenador (RLS: solo las suyas). */
export interface FichaParaAcceso {
  id: string;
  coach_id: string;
  email: string | null;
  user_id: string | null;
}

/** El alta resuelta que creó o completó la ficha, con su invitación. */
export interface AltaParaAcceso {
  coach_id: string;
  estado: string;
  athlete_id: string | null;
  /** Cuándo envió el atleta el cuestionario (se reescribe en cada reenvío). */
  consentimiento_salud_en: string;
  invitacion: {
    coach_id: string;
    tipo: string;
    athlete_id: string | null;
    caduca_en: string;
    revocada_en: string | null;
  } | null;
}

export type Decision =
  | { invitar: true; email: string }
  | { invitar: false; motivo: MotivoSinInvitar };

export type MotivoSinInvitar =
  | "ya_tiene_cuenta"
  | "sin_ficha"
  | "sin_email"
  | "email_distinto"
  | "sin_alta"
  | "alta_de_otro"
  | "enlace_no_valido";

/**
 * Se invita SOLO si: la ficha es del entrenador que lo pide y no tiene cuenta;
 * hay un alta suya CREADA que apunta a esa ficha; el enlace por el que llegó
 * era del mismo entrenador, no estaba revocado y no había caducado cuando el
 * atleta lo envió (un «para completar» además apunta a ESA ficha); y el correo
 * que el entrenador confirmó es el de la ficha.
 */
export function decidirAcceso(e: {
  coachId: string;
  emailConfirmado: string;
  ficha: FichaParaAcceso | null;
  alta: AltaParaAcceso | null;
}): Decision {
  const no = (motivo: MotivoSinInvitar): Decision => ({ invitar: false, motivo });
  const { ficha, alta, coachId } = e;
  if (!ficha || ficha.coach_id !== coachId) return no("sin_ficha");
  if (ficha.user_id) return no("ya_tiene_cuenta");
  const email = normalizarEmail(ficha.email);
  if (!EMAIL.test(email)) return no("sin_email");
  if (normalizarEmail(e.emailConfirmado) !== email) return no("email_distinto");

  if (!alta || alta.estado !== "creado" || alta.athlete_id !== ficha.id) return no("sin_alta");
  if (alta.coach_id !== coachId) return no("alta_de_otro");
  const inv = alta.invitacion;
  if (!inv || inv.coach_id !== coachId) return no("alta_de_otro");
  if (inv.revocada_en) return no("enlace_no_valido");
  const enviada = Date.parse(alta.consentimiento_salud_en);
  const caduca = Date.parse(inv.caduca_en);
  if (!Number.isFinite(enviada) || !Number.isFinite(caduca) || enviada > caduca) return no("enlace_no_valido");
  if (inv.tipo === "completar" && inv.athlete_id !== ficha.id) return no("enlace_no_valido");

  return { invitar: true, email };
}

export type Desenlace =
  | { estado: "enviado"; email: string }
  | { estado: "ya_tiene_cuenta" }
  | { estado: "no_enviado"; motivo: MotivoSinInvitar | "sin_clave" | "fallo" };

/**
 * La respuesta de `auth.admin.inviteUserByEmail`. Si ya hay un usuario
 * CONFIRMADO con ese correo, Auth contesta `email_exists` (422): no se crea
 * otro; esa persona entra con su contraseña o la recupera. Si el usuario
 * existe pero aún no ha puesto la contraseña, Auth reenvía la invitación (es
 * el reenvío idempotente).
 */
export function desenlaceDeLaInvitacion(
  email: string,
  error: { code?: string; status?: number; message?: string } | null,
): Desenlace {
  if (!error) return { estado: "enviado", email };
  if (error.code === "email_exists" || error.code === "user_already_exists" || /already been registered/i.test(error.message ?? "")) {
    return { estado: "ya_tiene_cuenta" };
  }
  return { estado: "no_enviado", motivo: "fallo" };
}

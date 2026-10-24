import { describe, expect, it, vi } from "vitest";

import { enviarAcceso, type ClienteAdmin, type ClienteSesion } from "./acceso-servidor";

const COACH = "11111111-1111-4111-8111-111111111111";
const ATLETA = "33333333-3333-4333-8333-333333333333";

/** La base, vista con la sesión del entrenador: una ficha y su alta. */
function sesion(ficha: unknown, altas: unknown[] = [ALTA]): ClienteSesion {
  return {
    from: (tabla: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: tabla === "athletes" ? ficha : null, error: null }),
          eq: () => ({ order: () => ({ limit: async () => ({ data: altas, error: null }) }) }),
        }),
      }),
    }),
  } as unknown as ClienteSesion;
}
const FICHA = { id: ATLETA, coach_id: COACH, email: "ana@ejemplo.test", user_id: null };
const ALTA = {
  coach_id: COACH,
  estado: "creado",
  athlete_id: ATLETA,
  consentimiento_salud_en: "2026-10-20T10:00:00Z",
  alta_invitaciones: { coach_id: COACH, tipo: "individual", athlete_id: null, caduca_en: "2026-11-19T10:00:00Z", revocada_en: null },
};

function admin(error: { code?: string; status?: number } | null = null) {
  const inviteUserByEmail = vi.fn(async () => ({ error }));
  return { cliente: { auth: { admin: { inviteUserByEmail } } } as ClienteAdmin, inviteUserByEmail };
}

const base = { coachId: COACH, athleteId: ATLETA, emailConfirmado: "ana@ejemplo.test", redirectTo: "https://atleta.test/auth/confirm" };

describe("enviarAcceso", () => {
  it("invita al correo de la ficha y vuelve a /auth/confirm de la app del atleta", async () => {
    const a = admin();
    const r = await enviarAcceso({ ...base, sesion: sesion(FICHA), admin: a.cliente });
    expect(r).toEqual({ estado: "enviado", email: "ana@ejemplo.test" });
    expect(a.inviteUserByEmail).toHaveBeenCalledWith("ana@ejemplo.test", { redirectTo: "https://atleta.test/auth/confirm" });
  });

  it("idempotente: con la cuenta ya enlazada no llama a Auth", async () => {
    const a = admin();
    const r = await enviarAcceso({ ...base, sesion: sesion({ ...FICHA, user_id: "u1" }), admin: a.cliente });
    expect(r).toEqual({ estado: "ya_tiene_cuenta" });
    expect(a.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("idempotente: si Auth ya tiene ese correo confirmado, no crea otra cuenta", async () => {
    const a = admin({ code: "email_exists", status: 422 });
    expect(await enviarAcceso({ ...base, sesion: sesion(FICHA), admin: a.cliente })).toEqual({ estado: "ya_tiene_cuenta" });
  });

  it("sin alta creada para la ficha no se invita", async () => {
    const a = admin();
    const r = await enviarAcceso({ ...base, sesion: sesion(FICHA, []), admin: a.cliente });
    expect(r).toEqual({ estado: "no_enviado", motivo: "sin_alta" });
    expect(a.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("la ficha que la RLS no deja ver (de otro entrenador) no se invita", async () => {
    const a = admin();
    expect(await enviarAcceso({ ...base, sesion: sesion(null), admin: a.cliente })).toEqual({ estado: "no_enviado", motivo: "sin_ficha" });
    expect(a.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("sin la clave de servicio lo dice, no revienta", async () => {
    expect(await enviarAcceso({ ...base, sesion: sesion(FICHA), admin: null })).toEqual({ estado: "no_enviado", motivo: "sin_clave" });
  });
});

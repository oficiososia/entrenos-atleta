import { describe, expect, it } from "vitest";

import { decidirAcceso, desenlaceDeLaInvitacion, type AltaParaAcceso, type FichaParaAcceso } from "./acceso";

const COACH = "11111111-1111-4111-8111-111111111111";
const OTRO = "22222222-2222-4222-8222-222222222222";
const ATLETA = "33333333-3333-4333-8333-333333333333";

const ficha = (o: Partial<FichaParaAcceso> = {}): FichaParaAcceso => ({
  id: ATLETA,
  coach_id: COACH,
  email: "Ana@Ejemplo.test",
  user_id: null,
  ...o,
});
const alta = (o: Partial<AltaParaAcceso> = {}, inv: Partial<NonNullable<AltaParaAcceso["invitacion"]>> = {}): AltaParaAcceso => ({
  coach_id: COACH,
  estado: "creado",
  athlete_id: ATLETA,
  consentimiento_salud_en: "2026-10-20T10:00:00Z",
  invitacion: { coach_id: COACH, tipo: "individual", athlete_id: null, caduca_en: "2026-11-19T10:00:00Z", revocada_en: null, ...inv },
  ...o,
});
const decide = (o: { ficha?: FichaParaAcceso | null; alta?: AltaParaAcceso | null; email?: string; coach?: string } = {}) =>
  decidirAcceso({
    coachId: o.coach ?? COACH,
    emailConfirmado: o.email ?? "ana@ejemplo.test ",
    ficha: o.ficha === undefined ? ficha() : o.ficha,
    alta: o.alta === undefined ? alta() : o.alta,
  });

describe("decidirAcceso: solo se invita con un alta válida del entrenador correcto", () => {
  it("el caso bueno invita al correo de la ficha, normalizado", () => {
    expect(decide()).toEqual({ invitar: true, email: "ana@ejemplo.test" });
  });

  it("idempotente: si la ficha ya tiene cuenta no se invita otra vez", () => {
    expect(decide({ ficha: ficha({ user_id: OTRO }) })).toEqual({ invitar: false, motivo: "ya_tiene_cuenta" });
  });

  it("la ficha de otro entrenador (o que la RLS no deja ver) no", () => {
    expect(decide({ ficha: null })).toMatchObject({ invitar: false, motivo: "sin_ficha" });
    expect(decide({ coach: OTRO })).toMatchObject({ invitar: false, motivo: "sin_ficha" });
  });

  it("el correo que confirmó el entrenador tiene que ser el de la ficha", () => {
    expect(decide({ email: "otra@ejemplo.test" })).toMatchObject({ invitar: false, motivo: "email_distinto" });
    expect(decide({ ficha: ficha({ email: null }) })).toMatchObject({ invitar: false, motivo: "sin_email" });
    expect(decide({ ficha: ficha({ email: "no-es-correo" }), email: "no-es-correo" })).toMatchObject({ motivo: "sin_email" });
  });

  it("sin alta creada para ESA ficha no hay invitación (la ficha a secas no basta)", () => {
    expect(decide({ alta: null })).toMatchObject({ motivo: "sin_alta" });
    expect(decide({ alta: alta({ estado: "pendiente" }) })).toMatchObject({ motivo: "sin_alta" });
    expect(decide({ alta: alta({ estado: "descartado" }) })).toMatchObject({ motivo: "sin_alta" });
    expect(decide({ alta: alta({ athlete_id: OTRO }) })).toMatchObject({ motivo: "sin_alta" });
  });

  it("el alta o el enlace de otro entrenador no", () => {
    expect(decide({ alta: alta({ coach_id: OTRO }) })).toMatchObject({ motivo: "alta_de_otro" });
    expect(decide({ alta: alta({}, { coach_id: OTRO }) })).toMatchObject({ motivo: "alta_de_otro" });
    expect(decide({ alta: alta({ invitacion: null }) })).toMatchObject({ motivo: "alta_de_otro" });
  });

  it("un enlace revocado o que ya había caducado cuando se envió no vale", () => {
    expect(decide({ alta: alta({}, { revocada_en: "2026-10-19T00:00:00Z" }) })).toMatchObject({ motivo: "enlace_no_valido" });
    expect(decide({ alta: alta({ consentimiento_salud_en: "2026-11-20T00:00:00Z" }) })).toMatchObject({ motivo: "enlace_no_valido" });
    expect(decide({ alta: alta({ consentimiento_salud_en: "basura" }) })).toMatchObject({ motivo: "enlace_no_valido" });
  });

  it("un enlace «para completar» solo vale para SU ficha", () => {
    expect(decide({ alta: alta({}, { tipo: "completar", athlete_id: ATLETA }) })).toMatchObject({ invitar: true });
    expect(decide({ alta: alta({}, { tipo: "completar", athlete_id: OTRO }) })).toMatchObject({ motivo: "enlace_no_valido" });
  });
});

describe("desenlaceDeLaInvitacion", () => {
  it("sin error, enviado", () => {
    expect(desenlaceDeLaInvitacion("a@b.test", null)).toEqual({ estado: "enviado", email: "a@b.test" });
  });
  it("si ya hay una cuenta confirmada con ese correo: a entrar o recuperar, no otra cuenta", () => {
    expect(desenlaceDeLaInvitacion("a@b.test", { code: "email_exists", status: 422 })).toEqual({ estado: "ya_tiene_cuenta" });
    expect(desenlaceDeLaInvitacion("a@b.test", { message: "A user with this email address has already been registered" })).toEqual({
      estado: "ya_tiene_cuenta",
    });
  });
  it("cualquier otro fallo, no enviado", () => {
    expect(desenlaceDeLaInvitacion("a@b.test", { code: "over_email_send_rate_limit", status: 429 })).toEqual({
      estado: "no_enviado",
      motivo: "fallo",
    });
  });
});

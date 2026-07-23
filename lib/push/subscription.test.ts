import { describe, it, expect, afterEach } from "vitest";

import {
  getVapidPublicKey,
  isVapidConfigured,
  serializePushSubscription,
  urlBase64ToUint8Array,
  type PushSubscriptionPayload,
} from "./subscription";

/* -------------------------------------------------------------------------- */
/* urlBase64ToUint8Array — decodifica base64url (padding + chars url-safe)     */
/* -------------------------------------------------------------------------- */

describe("urlBase64ToUint8Array", () => {
  it("decodifica un base64url SIN padding (caso VAPID típico)", () => {
    // "Hello" = [72,101,108,108,111]; base64 "SGVsbG8=" → base64url "SGVsbG8".
    const out = urlBase64ToUint8Array("SGVsbG8");
    expect(Array.from(out)).toEqual([72, 101, 108, 108, 111]);
  });

  it("deshace la sustitución url-safe (- → +, _ → /)", () => {
    // [251,255] en base64 estándar es "+/8="; en base64url es "-_8".
    const out = urlBase64ToUint8Array("-_8");
    expect(Array.from(out)).toEqual([251, 255]);
  });

  it("es equivalente a decodificar el base64 estándar con padding", () => {
    // Mismo contenido, notación distinta: el resultado debe coincidir.
    expect(Array.from(urlBase64ToUint8Array("SGVsbG8"))).toEqual(
      Array.from(urlBase64ToUint8Array("SGVsbG8=")),
    );
  });
});

/* -------------------------------------------------------------------------- */
/* getVapidPublicKey / isVapidConfigured — gate de "feature encendible"        */
/* -------------------------------------------------------------------------- */

describe("clave VAPID pública (NEXT_PUBLIC_VAPID_PUBLIC_KEY)", () => {
  const original = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    } else {
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = original;
    }
  });

  it("sin env → no configurado (null / false), nunca lanza", () => {
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    expect(getVapidPublicKey()).toBeNull();
    expect(isVapidConfigured()).toBe(false);
  });

  it("env vacía o solo espacios → tratada como no configurada", () => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "   ";
    expect(getVapidPublicKey()).toBeNull();
    expect(isVapidConfigured()).toBe(false);
  });

  it("env con valor → configurado y devuelto sin espacios", () => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "  BExampleKey123  ";
    expect(getVapidPublicKey()).toBe("BExampleKey123");
    expect(isVapidConfigured()).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* serializePushSubscription — aplana PushSubscription → payload persistible   */
/* -------------------------------------------------------------------------- */

describe("serializePushSubscription", () => {
  // Stub mínimo con la forma que devuelve PushSubscription.toJSON().
  function fakeSubscription(json: PushSubscriptionJSON): PushSubscription {
    return { toJSON: () => json } as unknown as PushSubscription;
  }

  it("extrae endpoint + p256dh + auth", () => {
    const out = serializePushSubscription(
      fakeSubscription({
        endpoint: "https://push.example.com/abc",
        keys: { p256dh: "PUB", auth: "SECRET" },
      }),
    );
    expect(out).toEqual<PushSubscriptionPayload>({
      endpoint: "https://push.example.com/abc",
      p256dh: "PUB",
      auth: "SECRET",
    });
  });

  it("devuelve null si faltan las claves (fallo suave, no lanza)", () => {
    expect(
      serializePushSubscription(
        fakeSubscription({ endpoint: "https://push.example.com/abc" }),
      ),
    ).toBeNull();
  });

  it("devuelve null si falta el endpoint", () => {
    expect(
      serializePushSubscription(
        fakeSubscription({ keys: { p256dh: "PUB", auth: "SECRET" } }),
      ),
    ).toBeNull();
  });
});

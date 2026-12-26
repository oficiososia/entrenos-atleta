import { describe, expect, it } from "vitest";

import { vueltaAlChatDesde } from "./vuelta";

describe("a dónde vuelve una conversación según `?desde=`", () => {
  it("conoce la lista de mensajes y los avisos", () => {
    expect(vueltaAlChatDesde("mensajes")).toEqual({ href: "/grupo/mensajes", texto: "Mensajes" });
    expect(vueltaAlChatDesde("avisos")).toEqual({ href: "/avisos", texto: "Avisos" });
  });

  it("sin `desde`, repetido o inventado es `null`: de la dirección no sale nunca un href", () => {
    for (const valor of [undefined, null, "", "hoy", "/avisos", "https://otra.parte", "constructor", "toString", "__proto__", ["avisos"], ["mensajes", "avisos"]]) {
      expect(vueltaAlChatDesde(valor)).toBeNull();
    }
  });
});

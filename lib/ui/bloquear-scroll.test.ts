import { describe, expect, it, vi } from "vitest";

import { crearBloqueo } from "./bloquear-scroll";

describe("bloqueo del scroll con pila", () => {
  it("aplica con la primera capa y deshace con la última", () => {
    const deshacer = vi.fn();
    const aplicar = vi.fn(() => deshacer);
    const bloquear = crearBloqueo(aplicar);

    const soltarHoja = bloquear();
    const soltarAviso = bloquear();
    expect(aplicar).toHaveBeenCalledTimes(1);

    soltarAviso();
    expect(deshacer).not.toHaveBeenCalled();
    soltarHoja();
    expect(deshacer).toHaveBeenCalledTimes(1);
  });

  it("soltar dos veces cuenta una sola", () => {
    const deshacer = vi.fn();
    const bloquear = crearBloqueo(() => deshacer);

    const a = bloquear();
    const b = bloquear();
    a();
    a();
    expect(deshacer).not.toHaveBeenCalled();
    b();
    expect(deshacer).toHaveBeenCalledTimes(1);
  });

  it("dice si queda alguna capa bloqueando", () => {
    const bloquear = crearBloqueo(() => () => {});
    expect(bloquear.hay()).toBe(false);
    const a = bloquear();
    const b = bloquear();
    a();
    expect(bloquear.hay()).toBe(true);
    b();
    expect(bloquear.hay()).toBe(false);
  });

  it("vuelve a aplicar si se abre otra después de cerrarlas todas", () => {
    const aplicar = vi.fn(() => () => {});
    const bloquear = crearBloqueo(aplicar);
    bloquear()();
    bloquear()();
    expect(aplicar).toHaveBeenCalledTimes(2);
  });
});

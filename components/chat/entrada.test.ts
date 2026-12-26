import { describe, expect, it, vi } from "vitest";

import { RELOJ_AL_DIA_MS, VIGIA_MS } from "@/components/forma/entrada";

import { animarLlegada, enMilisegundos, type EntornoDeLlegada } from "./entrada";

/** Una burbuja de mentira: apunta lo que se le pide y deja mover su reloj. */
function pieza() {
  const animacion = { currentTime: 0 as number | null, playState: "running", cancel: vi.fn() };
  const animate = vi.fn<(fotogramas: Keyframe[], opciones: KeyframeAnimationOptions) => typeof animacion>(() => animacion);
  return { animacion, animate, el: { animate } as unknown as Element };
}

const VARIABLES: Record<string, string> = { "--mov-y": "8px", "--mov-escala": "0.96", "--dur-base": "200ms", "--ease-out": "ease-out", "--ease-spring": "linear(0, 1)" };

/** Un navegador de mentira con el reloj al día y las citas guardadas para dispararlas a mano. */
function entorno(cambios: Partial<EntornoDeLlegada> = {}) {
  const citas: { hacer: () => void; ms: number; viva: boolean }[] = [];
  const e: EntornoDeLlegada = {
    ahora: () => 5000,
    reloj: () => 4990,
    movimientoReducido: () => false,
    variable: (_, nombre) => VARIABLES[nombre] ?? "",
    despues: (hacer, ms) => {
      const cita = { hacer, ms, viva: true };
      citas.push(cita);
      return cita;
    },
    olvidar: (cita) => {
      (cita as { viva: boolean }).viva = false;
    },
    ...cambios,
  };
  const disparar = (ms: number) => citas.filter((c) => c.viva && c.ms === ms).forEach((c) => c.hacer());
  return { e, citas, disparar };
}

describe("la llegada animada no deja nunca un mensaje invisible", () => {
  it("con el reloj al día, la burbuja salta con las medidas de la casa y sin dejar nada puesto", () => {
    const b = pieza();
    const { e } = entorno();
    expect(animarLlegada(b.el, "burbuja", e)).toBeTypeOf("function");
    expect(b.animate).toHaveBeenCalledWith(
      [
        { opacity: 0, transform: "translateY(8px) scale(0.96)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 450, easing: "linear(0, 1)" },
    );
    expect(b.animate.mock.calls[0][1]).not.toHaveProperty("fill");
  });

  it("«Mensajes nuevos» sube sin escala, lo que dure un cambio corto", () => {
    const a = pieza();
    animarLlegada(a.el, "aviso", entorno().e);
    expect(a.animate.mock.calls[0][0][0]).toEqual({ opacity: 0, transform: "translateY(8px) scale(1)" });
    expect(a.animate.mock.calls[0][1]).toEqual({ duration: 200, easing: "ease-out" });
  });

  it("con movimiento reducido no toca nada", () => {
    const b = pieza();
    expect(animarLlegada(b.el, "burbuja", entorno({ movimientoReducido: () => true }).e)).toBeUndefined();
    expect(b.animate).not.toHaveBeenCalled();
  });

  it("si el reloj de las animaciones no va al día (la página no pinta), no arranca", () => {
    for (const reloj of [null, 5000 - RELOJ_AL_DIA_MS - 1, 0]) {
      const b = pieza();
      expect(animarLlegada(b.el, "burbuja", entorno({ reloj: () => reloj }).e)).toBeUndefined();
      expect(b.animate).not.toHaveBeenCalled();
    }
  });

  it("si la curva no vale, se queda sin entrada y dibujada", () => {
    const el = {
      animate: () => {
        throw new TypeError("easing");
      },
    } as unknown as Element;
    expect(animarLlegada(el, "burbuja", entorno().e)).toBeUndefined();
  });

  it("si nace en pausa, se suelta en el acto y no deja citas", () => {
    const b = pieza();
    b.animacion.playState = "paused";
    const { e, citas } = entorno();
    expect(animarLlegada(b.el, "burbuja", e)).toBeUndefined();
    expect(b.animacion.cancel).toHaveBeenCalledTimes(1);
    expect(citas).toHaveLength(0);
  });

  it("el vigía la suelta si a los 400 ms no ha avanzado", () => {
    const b = pieza();
    const { e, disparar } = entorno();
    animarLlegada(b.el, "burbuja", e);
    disparar(VIGIA_MS);
    expect(b.animacion.cancel).toHaveBeenCalledTimes(1);
  });

  it("el vigía no molesta a la que sí avanza, y al acabar su tiempo se suelta siempre", () => {
    const b = pieza();
    const { e, disparar } = entorno();
    animarLlegada(b.el, "burbuja", e);
    b.animacion.currentTime = 380;
    disparar(VIGIA_MS);
    expect(b.animacion.cancel).not.toHaveBeenCalled();
    disparar(450 + 300);
    expect(b.animacion.cancel).toHaveBeenCalledTimes(1);
  });

  it("al desmontar se deshace y se olvidan las citas", () => {
    const b = pieza();
    const { e, citas } = entorno();
    animarLlegada(b.el, "burbuja", e)?.();
    expect(b.animacion.cancel).toHaveBeenCalledTimes(1);
    expect(citas.every((c) => !c.viva)).toBe(true);
  });

  it("lee las duraciones del CSS en ms o en s", () => {
    expect(enMilisegundos("200ms", 1)).toBe(200);
    expect(enMilisegundos("0.2s", 1)).toBe(200);
    expect(enMilisegundos("", 220)).toBe(220);
    expect(enMilisegundos("0ms", 220)).toBe(220);
  });
});

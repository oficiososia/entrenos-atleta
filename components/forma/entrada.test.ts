import { describe, expect, it, vi } from "vitest";

import { animarEntrada, ENTRADAS, RELOJ_AL_DIA_MS, VIGIA_MS, type Entorno } from "./entrada";

/** Un trazo de mentira: apunta lo que se le pide y deja mover su reloj. */
function trazo(entrada: string) {
  const animacion = { currentTime: 0 as number | null, playState: "running", cancel: vi.fn() };
  const animate = vi.fn<(fotogramas: Keyframe[], opciones: KeyframeAnimationOptions) => typeof animacion>(() => animacion);
  return { animacion, animate, getAttribute: (n: string) => (n === "data-entrada" ? entrada : null) };
}

function raizCon(...trazos: ReturnType<typeof trazo>[]) {
  return { querySelectorAll: () => trazos } as unknown as Element;
}

/** Un navegador de mentira con el reloj al día y las citas guardadas para dispararlas a mano. */
function entorno(cambios: Partial<Entorno> = {}) {
  const citas: { hacer: () => void; ms: number; viva: boolean }[] = [];
  const e: Entorno = {
    ahora: () => 5000,
    reloj: () => 4990,
    movimientoReducido: () => false,
    curva: () => "cubic-bezier(0.32, 0.72, 0, 1)",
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

describe("la entrada animada no deja nunca una gráfica vacía", () => {
  it("con el reloj al día, destapa la línea y hace aparecer lo demás, sin dejar nada puesto al acabar", () => {
    const linea = trazo("linea");
    const punto = trazo("punto");
    const { e } = entorno();
    const deshacer = animarEntrada(raizCon(linea, punto), e);

    expect(deshacer).toBeTypeOf("function");
    expect(linea.animate).toHaveBeenCalledWith(ENTRADAS.linea.fotogramas, {
      delay: 150,
      duration: 1200,
      easing: "cubic-bezier(0.32, 0.72, 0, 1)",
      fill: "backwards",
    });
    expect(punto.animate.mock.calls[0][1]).toMatchObject({ delay: 1100, duration: 450, fill: "backwards" });
  });

  it("con movimiento reducido no toca nada", () => {
    const linea = trazo("linea");
    const { e } = entorno({ movimientoReducido: () => true });
    expect(animarEntrada(raizCon(linea), e)).toBeUndefined();
    expect(linea.animate).not.toHaveBeenCalled();
  });

  it("si el navegador no está pintando (el reloj de las animaciones parado en 0), no toca nada", () => {
    const linea = trazo("linea");
    const { e } = entorno({ ahora: () => 7000, reloj: () => 0 });
    expect(animarEntrada(raizCon(linea), e)).toBeUndefined();
    expect(linea.animate).not.toHaveBeenCalled();
  });

  it("sin reloj de animaciones, o con él atrasado más de lo que dura un tropiezo, tampoco", () => {
    const sinReloj = trazo("linea");
    expect(animarEntrada(raizCon(sinReloj), entorno({ reloj: () => null }).e)).toBeUndefined();
    const atrasado = trazo("linea");
    expect(animarEntrada(raizCon(atrasado), entorno({ ahora: () => 5000, reloj: () => 5000 - RELOJ_AL_DIA_MS - 1 }).e)).toBeUndefined();
    expect(sinReloj.animate).not.toHaveBeenCalled();
    expect(atrasado.animate).not.toHaveBeenCalled();
  });

  it("el vigía suelta las animaciones si a los 400 ms no han avanzado: el trazo vuelve a estar dibujado", () => {
    const linea = trazo("linea");
    const rayas = trazo("rayas");
    const { e, disparar } = entorno();
    animarEntrada(raizCon(linea, rayas), e);

    linea.animacion.currentTime = 0;
    rayas.animacion.currentTime = null; // todavía sin empezar: el navegador no ha pintado ni un cuadro
    disparar(VIGIA_MS);
    expect(linea.animacion.cancel).toHaveBeenCalled();
    expect(rayas.animacion.cancel).toHaveBeenCalled();
  });

  it("el vigía las deja seguir si avanzan", () => {
    const linea = trazo("linea");
    const { e, disparar } = entorno();
    animarEntrada(raizCon(linea), e);
    linea.animacion.currentTime = 390;
    disparar(VIGIA_MS);
    expect(linea.animacion.cancel).not.toHaveBeenCalled();
  });

  it("al acabar su tiempo se sueltan siempre, hayan pintado o no", () => {
    const linea = trazo("linea");
    const punto = trazo("punto");
    const { e, citas, disparar } = entorno();
    animarEntrada(raizCon(linea, punto), e);
    linea.animacion.currentTime = 390;
    punto.animacion.currentTime = 390;
    const cierre = Math.max(...citas.map((c) => c.ms));
    expect(cierre).toBe(1100 + 450 + 300);
    disparar(cierre);
    expect(linea.animacion.cancel).toHaveBeenCalled();
    expect(punto.animacion.cancel).toHaveBeenCalled();
  });

  it("deshacerla (al desmontar) suelta las animaciones y olvida las citas", () => {
    const linea = trazo("linea");
    const { e, citas } = entorno();
    animarEntrada(raizCon(linea), e)!();
    expect(linea.animacion.cancel).toHaveBeenCalled();
    expect(citas.every((c) => !c.viva)).toBe(true);
  });

  it("si el navegador rechaza la animación, no queda ninguna a medias", () => {
    const linea = trazo("linea");
    const rota = trazo("punto");
    rota.animate.mockImplementation(() => {
      throw new TypeError("easing");
    });
    const { e, citas } = entorno();
    expect(animarEntrada(raizCon(linea, rota), e)).toBeUndefined();
    expect(linea.animacion.cancel).toHaveBeenCalled();
    expect(citas).toHaveLength(0);
  });

  it("un trazo sin entrada conocida se queda como está", () => {
    const rara = trazo("otra");
    expect(animarEntrada(raizCon(rara), entorno().e)).toBeUndefined();
    expect(rara.animate).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from "vitest";

import { decidirAlMontar, ENTRA, haEntrado, rectanguloVisible, relojAlDia } from "@/lib/ui/entrada-en-pantalla";

const BASE = {
  hayObservador: true,
  reducirMovimiento: false,
  nacioHidratando: false,
  visibleYa: true,
  yaEntro: false,
};

describe("decidirAlMontar", () => {
  it("lo que monta el cliente a la vista entra ya, sin esperar a nadie", () => {
    expect(decidirAlMontar(BASE)).toBe("ya");
    // No necesita observador: no hay nada que vigilar.
    expect(decidirAlMontar({ ...BASE, hayObservador: false })).toBe("ya");
  });

  it("lo que el servidor ya pintó a la vista no se repinta", () => {
    expect(decidirAlMontar({ ...BASE, nacioHidratando: true })).toBe("quieta");
  });

  it("lo que está fuera de la pantalla entra al asomar, lo pinte quien lo pinte", () => {
    expect(decidirAlMontar({ ...BASE, visibleYa: false })).toBe("al-asomar");
    expect(decidirAlMontar({ ...BASE, nacioHidratando: true, visibleYa: false })).toBe("al-asomar");
  });

  it("fuera de la pantalla y sin observador, con movimiento reducido o si ya entró: sin entrada", () => {
    expect(decidirAlMontar({ ...BASE, visibleYa: false, hayObservador: false })).toBe("quieta");
    expect(decidirAlMontar({ ...BASE, reducirMovimiento: true })).toBe("quieta");
    expect(decidirAlMontar({ ...BASE, yaEntro: true })).toBe("quieta");
  });

  it("ninguna decisión es «esconder y esperar»: el dato está dibujado por defecto", () => {
    const todas = [true, false].flatMap((a) =>
      [true, false].flatMap((b) =>
        [true, false].flatMap((c) =>
          [true, false].flatMap((d) =>
            [true, false].map((e) => decidirAlMontar({ hayObservador: a, reducirMovimiento: b, nacioHidratando: c, visibleYa: d, yaEntro: e })),
          ),
        ),
      ),
    );
    expect(new Set(todas)).toEqual(new Set(["quieta", "ya", "al-asomar"]));
  });
});

describe("relojAlDia", () => {
  it("el navegador pintó hace un instante", () => {
    expect(relojAlDia(1000, 990, 250)).toBe(true);
    expect(relojAlDia(1000, 750, 250)).toBe(true);
  });

  it("un reloj parado (la página no pinta) o que no existe no está al día", () => {
    expect(relojAlDia(7000, 0, 250)).toBe(false);
    expect(relojAlDia(1000, 749, 250)).toBe(false);
    expect(relojAlDia(1000, null, 250)).toBe(false);
    expect(relojAlDia(1000, undefined, 250)).toBe(false);
  });
});

describe("haEntrado", () => {
  it("con el 30 % a la vista", () => {
    expect(haEntrado(0.29, 100, 800)).toBe(false);
    expect(haEntrado(0.3, 100, 800)).toBe(true);
  });

  it("una pieza muy alta entra al ocupar media ventana", () => {
    expect(haEntrado(0.2, 400, 800)).toBe(true);
    expect(haEntrado(0.2, 399, 800)).toBe(false);
  });
});

describe("rectanguloVisible", () => {
  it("cualquier trozo dentro de la ventana cuenta", () => {
    expect(rectanguloVisible({ top: 790, bottom: 900, left: 0, right: 100 }, 400, 800)).toBe(true);
    expect(rectanguloVisible({ top: 800, bottom: 900, left: 0, right: 100 }, 400, 800)).toBe(false);
    expect(rectanguloVisible({ top: -100, bottom: 0, left: 0, right: 100 }, 400, 800)).toBe(false);
  });
});

describe("ENTRA", () => {
  it("la línea lleva pathLength=1 para dibujarse sin medirla", () => {
    expect(ENTRA.linea.pathLength).toBe(1);
    expect(ENTRA.barra["data-entra"]).toBe("barra");
  });
});

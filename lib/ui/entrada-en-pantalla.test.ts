import { describe, expect, it } from "vitest";

import { decidirAlMontar, ENTRA, haEntrado, rectanguloVisible } from "@/lib/ui/entrada-en-pantalla";

const BASE = {
  hayObservador: true,
  reducirMovimiento: false,
  relojAlDia: true,
  nacioHidratando: false,
  visibleYa: true,
  yaEntro: false,
};

describe("decidirAlMontar", () => {
  it("lo que monta el cliente espera a entrar", () => {
    expect(decidirAlMontar(BASE)).toBe("espera");
    expect(decidirAlMontar({ ...BASE, visibleYa: false })).toBe("espera");
  });

  it("lo que el servidor ya pintó a la vista no se repinta", () => {
    expect(decidirAlMontar({ ...BASE, nacioHidratando: true })).toBe("quieta");
  });

  it("lo que el servidor pintó fuera de la pantalla sí entra", () => {
    expect(decidirAlMontar({ ...BASE, nacioHidratando: true, visibleYa: false })).toBe("espera");
  });

  it("sin observador, con movimiento reducido o si ya entró, se pinta directa", () => {
    expect(decidirAlMontar({ ...BASE, hayObservador: false })).toBe("quieta");
    expect(decidirAlMontar({ ...BASE, reducirMovimiento: true })).toBe("quieta");
    expect(decidirAlMontar({ ...BASE, yaEntro: true })).toBe("quieta");
  });

  it("con el reloj de las animaciones parado no se esconde: nadie vendría a enseñarla", () => {
    expect(decidirAlMontar({ ...BASE, relojAlDia: false })).toBe("quieta");
    expect(decidirAlMontar({ ...BASE, relojAlDia: false, nacioHidratando: true, visibleYa: false })).toBe("quieta");
  });
});

describe("haEntrado", () => {
  it("con el 30 % a la vista", () => {
    expect(haEntrado(0.29, 100, 800)).toBe(false);
    expect(haEntrado(0.3, 100, 800)).toBe(true);
  });

  it("una gráfica muy alta entra al ocupar media ventana", () => {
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

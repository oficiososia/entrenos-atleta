import { describe, expect, it } from "vitest";

import { conOrigen, hrefDeLaSesion, vuelveAAvisos } from "./destinos";
import {
  atletaCorto,
  conLeido,
  conTodoLeido,
  cookieDeLeidos,
  cuantosSinLeer,
  escribirLeidos,
  estaLeido,
  leerLeidos,
  NADA_LEIDO,
  podar,
  valorEnLasCookies,
} from "./leidos";
import type { Novedad } from "./modelo";

const ATLETA = atletaCorto("00000000-0000-4000-8000-0000000000a1");

const N = (id: string, cuandoMs: number, leidoEnOrigen = false): Novedad => ({ id, cuandoMs, leidoEnOrigen });

describe("lo leído en el dispositivo", () => {
  it("va y vuelve de la cookie", () => {
    const l = { hasta: 1_800_000_000_000, ids: ["m11111111", "p222222223"] };
    const crudo = escribirLeidos(l, ATLETA);
    expect(crudo).toMatch(/^1\.00000000\.[a-z0-9]+\.m11111111_p222222223$/);
    expect(leerLeidos(crudo, ATLETA)).toEqual(l);
  });

  it("lo de otro atleta, o cualquier cosa rara, es «nada leído»", () => {
    const crudo = escribirLeidos({ hasta: 5, ids: ["m1a"] }, ATLETA);
    expect(leerLeidos(crudo, "ffffffff")).toEqual(NADA_LEIDO);
    expect(leerLeidos(null, ATLETA)).toEqual(NADA_LEIDO);
    expect(leerLeidos("2.00000000.5.", ATLETA)).toEqual(NADA_LEIDO);
    expect(leerLeidos("1.00000000.zz!.", ATLETA).hasta).toBeGreaterThanOrEqual(0);
    expect(leerLeidos("1.00000000.5.<script>_m1a", ATLETA)).toEqual({ hasta: 5, ids: ["m1a"] });
  });

  it("la línea de la cookie no caduca en un año y solo va por https si la página va", () => {
    const linea = cookieDeLeidos({ hasta: 0, ids: [] }, ATLETA, true);
    expect(linea).toContain("nexo_avisos=1.00000000.0.");
    expect(linea).toContain("path=/");
    expect(linea).toContain("samesite=lax");
    expect(linea).toContain("max-age=34560000");
    expect(linea.endsWith("; secure")).toBe(true);
    expect(cookieDeLeidos(NADA_LEIDO, ATLETA, false)).not.toContain("secure");
  });

  it("encuentra su valor entre las demás cookies", () => {
    expect(valorEnLasCookies("a=1; nexo_avisos=1.00000000.5.m1a; b=2")).toBe("1.00000000.5.m1a");
    expect(valorEnLasCookies("a=1; b=2")).toBeNull();
    expect(valorEnLasCookies("")).toBeNull();
  });

  it("un aviso está leído por su origen, por «hasta» o por tocarlo", () => {
    const l = { hasta: 100, ids: ["c5"] };
    expect(estaLeido(N("m1", 500, true), l)).toBe(true);
    expect(estaLeido(N("m2", 100), l)).toBe(true);
    expect(estaLeido(N("c5", 500), l)).toBe(true);
    expect(estaLeido(N("m3", 101), l)).toBe(false);
    expect(cuantosSinLeer([N("m1", 500, true), N("m2", 100), N("c5", 500), N("m3", 101)], l)).toBe(1);
  });

  it("tocar uno lo lee, una sola vez", () => {
    const l = conLeido(NADA_LEIDO, "m11");
    expect(l.ids).toEqual(["m11"]);
    expect(conLeido(l, "m11")).toBe(l);
    expect(conLeido(l, "no vale")).toBe(l);
  });

  it("«Leer todo» lo cubre todo hasta ahora y vacía los sueltos", () => {
    const novedades = [N("m1", 200), N("r2", 900)];
    const l = conTodoLeido({ hasta: 50, ids: ["m1"] }, novedades, 700);
    expect(l).toEqual({ hasta: 900, ids: [] });
    expect(cuantosSinLeer(novedades, l)).toBe(0);
  });

  it("poda los sueltos que ya no están o que «hasta» cubre", () => {
    const l = { hasta: 100, ids: ["viejo", "m1", "m2"] };
    expect(podar(l, [N("m1", 50), N("m2", 200)])).toEqual({ hasta: 100, ids: ["m2"] });
    const igual = { hasta: 0, ids: ["m2"] };
    expect(podar(igual, [N("m2", 200)])).toBe(igual);
  });

  it("no guarda más de 30 sueltos", () => {
    let l = NADA_LEIDO;
    for (let i = 0; i < 50; i++) l = conLeido(l, `m${i}x`);
    expect(l.ids).toHaveLength(30);
    expect(l.ids.at(-1)).toBe("m49x");
    expect(escribirLeidos(l, ATLETA).length).toBeLessThan(400);
  });
});

describe("destinos", () => {
  it("añade el origen sin romper la consulta ni el ancla", () => {
    expect(conOrigen("/coach")).toBe("/coach?desde=avisos");
    expect(conOrigen("/calendario/dia/2026-12-22?sesion=abc")).toBe("/calendario/dia/2026-12-22?sesion=abc&desde=avisos");
    expect(conOrigen("/grupo#grupo-insignias")).toBe("/grupo?desde=avisos#grupo-insignias");
    expect(hrefDeLaSesion("2026-12-22", "abc")).toBe("/calendario/dia/2026-12-22?sesion=abc&desde=avisos");
  });

  it("solo «avisos» es venir de Avisos", () => {
    expect(vuelveAAvisos("avisos")).toBe(true);
    expect(vuelveAAvisos("hoy")).toBe(false);
    expect(vuelveAAvisos(["avisos", "avisos"])).toBe(false);
    expect(vuelveAAvisos(undefined)).toBe(false);
  });
});

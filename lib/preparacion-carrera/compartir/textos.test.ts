import { describe, expect, it } from "vitest";

import { creditoDeLaFoto, cuerpoDelNombre, fechaParaCompartir, fechaYLugar, textosParaCompartir, type DatosParaCompartir } from "./textos";

const SEVILLA: DatosParaCompartir = {
  clave: "media-sevilla",
  carrera: "Medio Maratón de Sevilla",
  distancia: "Media maratón",
  fecha: "2027-01-24",
  ciudad: "Sevilla",
  entrenador: "Borja Langarica Gines",
  foto: null,
};

describe("lo que dice el enlace compartido", () => {
  it("la fecha de la portada, con mayúscula; sin fecha, «Fecha por confirmar»", () => {
    expect(fechaParaCompartir("2027-01-24")).toBe("Domingo 24 de enero de 2027");
    expect(fechaParaCompartir(null)).toBe("Fecha por confirmar");
  });

  it("fecha y ciudad; sin ciudad, solo la fecha", () => {
    expect(fechaYLugar(SEVILLA)).toBe("Domingo 24 de enero de 2027 · Sevilla");
    expect(fechaYLugar({ ...SEVILLA, ciudad: null })).toBe("Domingo 24 de enero de 2027");
  });

  it("título, descripción y alt: la carrera, la fecha, la ciudad y el entrenador; tutea y sin emojis", () => {
    const t = textosParaCompartir(SEVILLA);
    expect(t.titulo).toBe("Medio Maratón de Sevilla · Tu plan de carrera con Borja Langarica Gines");
    expect(t.descripcion).toContain("Domingo 24 de enero de 2027 · Sevilla.");
    expect(t.descripcion).toContain("Pide tu plan");
    expect(t.descripcion.length).toBeLessThanOrEqual(200);
    expect(t.alt).toBe("Medio Maratón de Sevilla, Domingo 24 de enero de 2027 · Sevilla, con Borja Langarica Gines");
    for (const s of Object.values(t)) expect(s).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("el crédito de la foto, el de la portada", () => {
    expect(creditoDeLaFoto({ autor: "Ana", licencia: "CC BY-SA 4.0" })).toBe("Foto: Ana, CC BY-SA 4.0");
  });

  it("un nombre largo baja de cuerpo, nunca sube", () => {
    expect(cuerpoDelNombre("Maratón Valencia", 100)).toBe(100);
    expect(cuerpoDelNombre("Medio Maratón de Sevilla", 100)).toBe(88);
    expect(cuerpoDelNombre("IRONMAN 70.3 Vilamoura Algarve", 100)).toBe(76);
    expect(cuerpoDelNombre("Zurich Maratón de Barcelona y algo más largo todavía", 100)).toBe(64);
  });
});

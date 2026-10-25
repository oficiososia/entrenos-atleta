import { describe, expect, it } from "vitest";

import { avisoDeEmparejar, leerRespuestaEmparejar } from "./emparejar-con-entrenador";

describe("leerRespuestaEmparejar — el contrato de /api/atleta/emparejar", () => {
  it("emparejado, con o sin reloj", () => {
    expect(leerRespuestaEmparejar(200, { resultado: "emparejado", reloj: "recibe" })).toEqual({
      resultado: "emparejado",
      reloj: "recibe",
    });
    expect(leerRespuestaEmparejar(200, { resultado: "emparejado" })).toEqual({ resultado: "emparejado", reloj: null });
    expect(leerRespuestaEmparejar(200, { resultado: "emparejado", reloj: "inventado" })).toEqual({
      resultado: "emparejado",
      reloj: null,
    });
  });
  it("pendiente, ambiguo, ya-emparejado", () => {
    expect(leerRespuestaEmparejar(200, { resultado: "pendiente" }).resultado).toBe("pendiente");
    expect(leerRespuestaEmparejar(200, { resultado: "ambiguo" }).resultado).toBe("ambiguo");
    expect(leerRespuestaEmparejar(200, { resultado: "ya-emparejado" }).resultado).toBe("ya-emparejado");
  });
  it("404/405 = sin la ruta; 429 = limitado; lo que no entiende es error", () => {
    expect(leerRespuestaEmparejar(404, null).resultado).toBe("no-disponible");
    expect(leerRespuestaEmparejar(200, { resultado: "sin-configurar" }).resultado).toBe("no-disponible");
    expect(leerRespuestaEmparejar(429, null).resultado).toBe("limitado");
    expect(leerRespuestaEmparejar(200, { resultado: "otra" }).resultado).toBe("error");
    expect(leerRespuestaEmparejar(401, { error: "x" }).resultado).toBe("error");
  });
});

describe("avisoDeEmparejar", () => {
  it("emparejado → «Listo, tu entrenador ya te ve» y se apunta", () => {
    expect(avisoDeEmparejar({ resultado: "emparejado", reloj: null })).toEqual({
      tono: "ok",
      texto: "Listo, tu entrenador ya te ve.",
      marcar: true,
      reintentar: false,
    });
  });
  it("pendiente → no se apunta, dice por qué y ofrece comprobar de nuevo", () => {
    const a = avisoDeEmparejar({ resultado: "pendiente" });
    expect(a.marcar).toBe(false);
    expect(a.reintentar).toBe(true);
    expect(a.texto).toContain("Tu entrenador aún no ha aceptado tu solicitud en intervals.icu");
  });
  it("ambiguo → se apunta: lo termina su entrenador", () => {
    expect(avisoDeEmparejar({ resultado: "ambiguo" }).marcar).toBe(true);
  });
  it("error → no se apunta", () => {
    expect(avisoDeEmparejar({ resultado: "error" })).toMatchObject({ tono: "error", marcar: false });
  });
});

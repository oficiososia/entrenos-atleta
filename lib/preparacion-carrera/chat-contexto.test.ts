import { describe, expect, it } from "vitest";

import { instruccionesDelChat, mensajesDelTurno, preguntasSugeridas, resumenDeLaCarrera } from "./chat-contexto";
import { datosDeMuestra } from "./chat-de-muestra";
import type { DatosDelChat } from "./chat-modelo";

const D = datosDeMuestra();

describe("el contexto corto", () => {
  it("dice lo que hay, sin una sola cifra", () => {
    const r = resumenDeLaCarrera(D);
    expect(r).toContain("Zurich Maratón de Sevilla, en Sevilla (carrera a pie)");
    expect(r).toContain("supermercados, hoteles, farmacias");
    expect(r).toMatch(/Logística oficial: salida, meta, dorsal, consigna, cajones/);
    expect(r).not.toMatch(/\d/);
  });

  it("las instrucciones no llevan nada del atleta ni cifras de la carrera", () => {
    const i = instruccionesDelChat(D);
    expect(i).toMatch(/Eso no lo tengo; pregúntaselo a tu entrenador o a la organización\./);
    // Los únicos números son los de las reglas y sus ejemplos.
    expect(i.replace(/«[^»]*»/g, "").replace(/^\d+\. /gm, "")).not.toMatch(/\d/);
    expect(i).not.toMatch(/athlete|atleta_id|@|marca_s|objetivo/);
  });

  it("el historial corto va antes de la pregunta, con sus papeles", () => {
    const m = mensajesDelTurno(
      [
        { rol: "atleta", texto: "¿Y el dorsal?" },
        { rol: "asistente", texto: "En FIBES." },
      ],
      "¿Qué días?",
    );
    expect(m).toEqual([
      { role: "user", content: "¿Y el dorsal?" },
      { role: "assistant", content: "En FIBES." },
      { role: "user", content: "¿Qué días?" },
    ]);
  });
});

describe("las preguntas sugeridas", () => {
  it("las cuatro del diseño, si los datos las contestan", () => {
    expect(preguntasSugeridas(D)).toEqual([
      "¿Qué supermercado abre el domingo cerca de la salida?",
      "¿Dónde están los avituallamientos con gel?",
      "¿A qué hora cierra la consigna?",
      "¿Qué hotel hay a menos de 1 km de la meta?",
    ]);
  });

  it("las que no tienen respuesta no salen (y entran las de reserva)", () => {
    const d: DatosDelChat = {
      ...D,
      entorno: D.entorno.filter((l) => l.tipo !== "supermercado" && l.tipo !== "hotel"),
      carrera: { ...D.carrera, logistica: { dorsal: D.carrera.logistica!.dorsal } },
    };
    expect(preguntasSugeridas(d)).toEqual([
      "¿Dónde están los avituallamientos con gel?",
      "¿Cuándo y dónde recojo el dorsal?",
      "¿Dónde está la farmacia más cercana a la salida?",
      "¿Qué me toca cada día antes de la carrera?",
    ]);
  });

  it("sin nada, ninguna", () => {
    const vacio: DatosDelChat = { carrera: { ...D.carrera, avituallamientos: null, fecha: null, logistica: null }, entorno: [], cifras: null };
    expect(preguntasSugeridas(vacio)).toEqual([]);
  });
});

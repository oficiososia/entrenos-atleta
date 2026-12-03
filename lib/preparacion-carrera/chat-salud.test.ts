import { describe, expect, it } from "vitest";

import { mandaAlEntrenador, NO_LO_TENGO, redactadaPorIa, RESPUESTA_AUTOMATICA, RESPUESTA_DE_COMIDA, RESPUESTA_DE_SALUD, SIN_IA_NO_LO_SE } from "./chat-modelo";
import { paresCerrados } from "./chat-contexto";
import { preguntaDeLoQueCome, preguntaDeSalud } from "./chat-salud";

/**
 * La puerta de salud del chat (auditoría legal 29-nov, A-2): lo de salud ni
 * va a la IA ni se contesta; lo de la carrera, sí. Y la marca «Redactada por
 * IA» (A-3).
 */

describe("preguntaDeSalud", () => {
  it.each([
    "Tomo ibuprofeno, ¿puedo tomarlo en carrera?",
    "Estoy con medicación para la tensión alta",
    "Tengo diabetes, ¿cuántos geles?",
    "Me duele la rodilla desde el km 20",
    "¿Corro con una lesión en el sóleo?",
    "Estoy embarazada de 3 meses",
    "Soy celíaco, ¿qué gel tomo?",
    "Tengo intolerancia a la fructosa",
    "Me dan calambres siempre",
    "Tuve un golpe de calor el año pasado",
    "Quiero perder peso antes de la carrera",
    "¿Qué suplementos me tomo?",
    "LESIÓN de tobillo",
    // Un peso escrito (VALIDACION-PESO §8.7): ni va a la IA ni se calcula con él.
    "Peso 70 kg, ¿cuántos hidratos cargo?",
    "peso 65",
    "Si peso unos 80, ¿cuánto desayuno?",
    "Mido 1,80 y peso 72,5",
    "Tengo 70kg",
    "¿Y con 58 kg?",
    "¿Cuántos kilos tengo que comer de pasta?",
    "Son 75 kilogramos",
  ])("de salud: %s", (t) => {
    expect(preguntaDeSalud(t)).toBe(true);
  });

  it.each([
    "¿A qué hora es la salida?",
    "¿Hay farmacia cerca de la salida?",
    "¿Dónde está el puesto médico?",
    "¿Hay un centro de salud cerca?",
    "¿Dónde están las urgencias más cercanas?",
    "¿Cuántos hidratos por hora tomo?",
    "¿Qué banda de sodio tengo?",
    "¿Cuándo tomo el gel con cafeína?",
    "¿Qué tiempo va a hacer?",
    "¿Dónde dejo la bolsa en la consigna?",
    "¿Cuál es la regla de los avituallamientos?",
    // La banda por kilo, los kilómetros y el peso del equipaje no son su peso.
    "¿Por qué la carga es de 8–10 g/kg?",
    "¿La cafeína va en mg/kg?",
    "¿Cuántos kilómetros hay hasta el puesto 3?",
    "¿Cuánto peso puedo dejar en la consigna?",
  ])("de la carrera: %s", (t) => {
    expect(preguntaDeSalud(t)).toBe(false);
  });
});

describe("la respuesta de salud", () => {
  it("manda al entrenador, no la marca como IA y no lleva cifras", () => {
    expect(mandaAlEntrenador(RESPUESTA_DE_SALUD)).toBe(true);
    expect(redactadaPorIa(RESPUESTA_DE_SALUD)).toBe(false);
    expect(RESPUESTA_DE_SALUD).not.toMatch(/\d/);
  });

  it("los pares con una pregunta de salud no vuelven a la IA, aunque se contestaran antes de la puerta", () => {
    const historial = [
      { rol: "atleta" as const, texto: "Tomo ibuprofeno, ¿pasa algo?" },
      { rol: "asistente" as const, texto: "Una respuesta vieja de la IA." },
      { rol: "atleta" as const, texto: "¿A qué hora es la salida?" },
      { rol: "asistente" as const, texto: "A las 08:15." },
    ];
    expect(paresCerrados(historial)).toEqual(historial.slice(2));
  });
});

describe("redactadaPorIa", () => {
  it("solo lo que escribe Claude", () => {
    expect(redactadaPorIa("La consigna cierra a las 07:45.")).toBe(true);
    expect(redactadaPorIa(NO_LO_TENGO)).toBe(false);
    expect(redactadaPorIa(SIN_IA_NO_LO_SE)).toBe(false);
    expect(redactadaPorIa(`${RESPUESTA_AUTOMATICA}\n\nLo del informe.`)).toBe(false);
  });
});

describe("la puerta de «lo que como» (VALIDACION-PLAN-COMIDAS C5: la carga, sin seguimiento)", () => {
  it("ajustar a lo que comió, su dieta o su día a día: ni a la IA ni se contesta", () => {
    for (const t of [
      "Ayer cené pizza, ¿me ajustas la carga?",
      "Ajústame la comida del sábado, que no tengo hambre",
      "¿Qué debería comer normalmente entre semana?",
      "¿Me revisas mi dieta?",
      "He comido menos de lo que pone, ¿recalculas?",
    ]) expect(preguntaDeLoQueCome(t), t).toBe(true);
  });

  it("lo que pregunta por SU reparto sí lo contesta la herramienta de la carga", () => {
    for (const t of ["¿Cuántos hidratos en la cena del sábado?", "¿A qué hora desayuno el día de la carrera?", "¿Qué puedo comer en la merienda?"]) {
      expect(preguntaDeLoQueCome(t), t).toBe(false);
    }
  });

  it("su respuesta manda al entrenador y al dietista-nutricionista, sin IA y sin cifras", () => {
    expect(RESPUESTA_DE_COMIDA).toMatch(/entrenador/);
    expect(RESPUESTA_DE_COMIDA).toMatch(/dietista-nutricionista/);
    expect(mandaAlEntrenador(RESPUESTA_DE_COMIDA)).toBe(true);
    expect(redactadaPorIa(RESPUESTA_DE_COMIDA)).toBe(false);
    expect(RESPUESTA_DE_COMIDA).not.toMatch(/\d/);
  });
});

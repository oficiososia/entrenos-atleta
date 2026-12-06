/**
 * EL CONTEXTO CORTO del chat «Pregúntale a tu carrera»: las instrucciones, un
 * resumen de la carrera SIN cifras y el historial corto, solo sus pares
 * cerrados de pregunta y respuesta (`paresCerrados`; lo que devuelve
 * `chat_carrera_preguntar`). Y LAS PREGUNTAS SUGERIDAS, sacadas de los datos:
 * solo salen las que las herramientas pueden contestar.
 *
 * PRIVACIDAD: al modelo no llega NADA del atleta (ni nombre, ni correo, ni
 * ids, ni sus respuestas del formulario): la carrera es pública y sus cifras
 * las pide él con `cifra_del_informe`. Lo que escribe el atleta sí va
 * (`chat-ia.ts`).
 *
 * El resumen NO lleva números a propósito: un número que el modelo vea fuera
 * de una herramienta no lo puede decir (`chat-validador.ts`), así que no se le
 * tienta con la fecha ni la distancia: para eso, `dato_de_la_prueba`.
 *
 * Puro. Lo usan `chat-ia.ts` y la ruta (las sugeridas van a la hoja).
 */

import "server-only";

import type Anthropic from "@anthropic-ai/sdk";

import { cercaDe, cifraDelInforme, datoDeLaPrueba, logisticaDeLaCarrera } from "./chat-herramientas";
import { mandaAlEntrenador, NO_LO_TENGO, NOMBRES_DE_LUGAR, type DatosDelChat, type TurnoDelHistorial } from "./chat-modelo";
import { preguntaDeSalud } from "./chat-salud";
import { fmtFecha } from "./informe";

const DEPORTES: Record<string, string> = {
  triathlon: "triatlón",
  run: "carrera a pie",
  bike: "ciclismo",
  swim: "natación",
  duathlon: "duatlón",
  other: "otra",
};

const sinCifras = (s: string | null | undefined) => (s ?? "").replace(/\d+(?:[.,]\d+)*/g, "").replace(/\s{2,}/g, " ").trim();

/** Lo que el chat tiene de ESTA carrera, en palabras y sin números. */
export function resumenDeLaCarrera(d: DatosDelChat): string {
  const c = d.carrera;
  const tipos = [...new Set(d.entorno.map((l) => l.tipo))].map((t) => NOMBRES_DE_LUGAR[t]?.varios ?? t);
  const logistica = Object.keys(d.carrera.logistica ?? {});
  const lineas = [
    `Carrera: ${sinCifras(c.nombre) || "sin nombre"}${c.ciudad ? `, en ${sinCifras(c.ciudad)}` : ""} (${DEPORTES[c.deporte] ?? c.deporte}).`,
    `Ficha oficial: ${c.fecha ? "con fecha" : "sin fecha confirmada"}${c.hora_salida ? ", con hora de salida" : ""}${c.avituallamientos ? ", con avituallamientos" : ""}${c.cortes ? ", con cortes" : ""}${c.normativa_resumen ? ", con normativa" : ""}.`,
    logistica.length > 0 ? `Logística oficial: ${logistica.join(", ")}.` : "Logística oficial: no hay.",
    tipos.length > 0 ? `Sitios cerca (OpenStreetMap): ${tipos.join(", ")}.` : "Sitios cerca: no hay.",
    d.cifras?.plan
      ? `Informe del atleta: hecho (sus cifras, con cifra_del_informe)${d.cifras.plan.tomas?.estado === "plan" ? "; con sus tomas en carrera (clave tomas)" : ""}.`
      : "Informe del atleta: sin cifras.",
  ];
  return lineas.join("\n");
}

/** Las instrucciones del modelo. Cortas y sin cifras de la carrera. */
export function instruccionesDelChat(d: DatosDelChat): string {
  return [
    "Eres el asistente de Nexo para UNA carrera. Respondes al atleta de tú, en español, en una a tres frases cortas.",
    "",
    "REGLAS",
    "1. Solo sabes lo que devuelven las herramientas. Antes de responder, llama SIEMPRE al menos a una, aunque creas saber la respuesta: lo que no sale de una herramienta no se puede enseñar. No sabes nada de internet ni de otras carreras.",
    "2. Cada número que escribas tiene que estar, tal cual, en lo que devolvió una herramienta en ESTE turno. Copia los textos («450 m», «domingo 21 de febrero de 2027», «08:15»). No calcules, no conviertas unidades, no redondees, no sumes ni cuentes. Lo de «lo_que_pediste» es tu propia petición (radio, día, hora), no un dato: no lo repitas como cifra.",
    `3. Si una herramienta dice "hay": false, o la pregunta no es sobre esta carrera o no se contesta con las herramientas, responde exactamente: «${NO_LO_TENGO}»`,
    "4. Nada de consejo médico, dosis, suplementos, medicamentos ni diagnósticos. Nunca litros ni miligramos por hora: hidratación y sodio van en bandas (baja, moderada, alta).",
    "5. Si la respuesta es una lista, la pantalla ya enseña la tabla: di en una frase lo importante (el más cercano, si abre) sin repetir la lista.",
    "6. No digas de dónde sale cada dato ni pongas enlaces: las fuentes se ponen solas debajo.",
    "7. Las distancias son en línea recta. Si un sitio sale «sin horario», dilo así: no sabes si abre.",
    "8. Sin listas numeradas, sin Markdown y sin emojis.",
    "9. De sus productos solo sabes el tipo y sus cifras (cifra_del_informe, clave tomas). No propongas ningún producto ni marca que no salga de las herramientas.",
    "10. Nada de dosis de cafeína: ni por kilo ni fuera de sus tomas. Solo puedes decir los mg de cafeína de una toma o el total de sus tomas, tal cual salen.",
    "11. Si pregunta si le vale algo que da la carrera, contesta con la frase de para_ti tal cual (por ejemplo «Es el que usas: cuenta como toma» o «No cuenta en tu plan: no lo has probado en tus entrenos → sigue con el tuyo»). Nunca digas «te sirve», «no te sirve» ni «probablemente».",
    "",
    "LO QUE HAY",
    resumenDeLaCarrera(d),
  ].join("\n");
}

/** Pares del historial que van al modelo, como mucho (3 preguntas con su respuesta). */
const MAXIMO_DE_PARES = 3;

/**
 * Del historial, SOLO LOS PARES CERRADOS: una pregunta del atleta con su
 * respuesta justo detrás. QA 29-nov (en producción): las preguntas que se
 * quedaron «Sin respuesta» (la respuesta por reglas no se guarda sin el
 * secreto) iban al modelo como mensajes del atleta seguidos, y al preguntar
 * «¿A qué hora es la salida?» contestó también la comida y el perro de las
 * anteriores. Fuera también:
 *   · la respuesta suelta del principio (su pregunta quedó fuera del corte de 6);
 *   · los pares cuya respuesta fue «no lo sé» (`mandaAlEntrenador`): no le
 *     dan nada al modelo y le recuerdan una pregunta que ya se cerró;
 *   · los pares cuya PREGUNTA es de salud (`preguntaDeSalud`), aunque se
 *     contestaran antes de la puerta de salud: la salud no va a la IA.
 */
export function paresCerrados(historial: readonly TurnoDelHistorial[]): TurnoDelHistorial[] {
  const pares: Array<[TurnoDelHistorial, TurnoDelHistorial]> = [];
  for (let i = 0; i < historial.length - 1; i++) {
    const [pregunta, respuesta] = [historial[i]!, historial[i + 1]!];
    if (pregunta.rol !== "atleta" || respuesta.rol !== "asistente") continue;
    if (!mandaAlEntrenador(respuesta.texto) && !preguntaDeSalud(pregunta.texto)) pares.push([pregunta, respuesta]);
    i++;
  }
  return pares.slice(-MAXIMO_DE_PARES).flat();
}

/** El historial corto (solo los pares cerrados: `paresCerrados`) + la pregunta, como mensajes del modelo. */
export function mensajesDelTurno(historial: readonly TurnoDelHistorial[], pregunta: string): Anthropic.MessageParam[] {
  const fuera: Anthropic.MessageParam[] = paresCerrados(historial).map((t) =>
    t.rol === "atleta" ? { role: "user" as const, content: t.texto } : { role: "assistant" as const, content: t.texto },
  );
  fuera.push({ role: "user", content: pregunta });
  return fuera;
}

/* ── Las preguntas sugeridas ─────────────────────────────────────────────── */

const MAXIMO_DE_SUGERIDAS = 4;

/**
 * 3 o 4 preguntas listas, en el orden del diseño (§2), SOLO las que tienen
 * respuesta con estos datos: se prueba cada una con su herramienta.
 */
export function preguntasSugeridas(d: DatosDelChat): string[] {
  const fuera: string[] = [];
  const c = d.carrera;
  const conLugares = (r: ReturnType<typeof cercaDe>) => Array.isArray(r.paraElModelo.lugares) && (r.paraElModelo.lugares as unknown[]).length > 0;

  // 1. Supermercado abierto el día de la carrera cerca de la salida (en España, muchos cierran el domingo).
  if (c.fecha) {
    const r = cercaDe(d, { tipo: "supermercado", desde: "salida", max_km: 1.5, abierto: { dia: "dia_carrera" } });
    const abre = ((r.paraElModelo.lugares as Array<{ ese_dia?: string }> | undefined) ?? []).some((l) => l.ese_dia && l.ese_dia !== "sin horario");
    if (abre) fuera.push(`¿Qué supermercado abre el ${fmtFecha(c.fecha).split(" ")[0]} cerca de la salida?`);
  }
  // 2. Avituallamientos (con gel, si alguno lo da).
  const puntos = c.avituallamientos?.puntos ?? [];
  if (puntos.some((p) => p.da.some((x) => /gel/i.test(x)))) fuera.push("¿Dónde están los avituallamientos con gel?");
  else if (datoDeLaPrueba(d, "avituallamientos").tabla) fuera.push("¿Dónde están los avituallamientos?");
  // 2b. Sus tomas, si el informe las trae (y no están ocultas).
  if (cifraDelInforme(d, "tomas").tabla) fuera.push(d.cifras?.plan?.tomas?.productos.some((p) => p.tipo === "gel") ? "¿Cuándo me tomo cada gel?" : "¿Qué tomo en carrera y cuándo?");
  // 3. La consigna.
  if (logisticaDeLaCarrera(d, "consigna").paraElModelo.cierra_a_las) fuera.push("¿A qué hora cierra la consigna?");
  // 4. Un hotel a menos de 1 km de la meta (o de la salida, si la meta no está situada).
  const meta = d.carrera.logistica?.meta;
  const desde = meta && meta.lat !== null ? "meta" : "salida";
  if (conLugares(cercaDe(d, { tipo: "hotel", desde, max_km: 1 }))) fuera.push(`¿Qué hotel hay a menos de 1 km de la ${desde}?`);
  // De reserva, si alguna de las de arriba no tiene respuesta.
  if (logisticaDeLaCarrera(d, "dorsal").tabla) fuera.push("¿Cuándo y dónde recojo el dorsal?");
  if (conLugares(cercaDe(d, { tipo: "farmacia", desde: "salida", max_km: 2 }))) fuera.push("¿Dónde está la farmacia más cercana a la salida?");
  if (cifraDelInforme(d, "calendario").tabla) fuera.push("¿Qué me toca cada día antes de la carrera?");
  if (cifraDelInforme(d, "hidratos").paraElModelo.hay) fuera.push("¿Cuántos hidratos por hora dice mi informe?");
  return fuera.slice(0, MAXIMO_DE_SUGERIDAS);
}

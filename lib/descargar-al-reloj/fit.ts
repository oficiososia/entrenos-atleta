import "server-only";

/**
 * fit.ts — Los BYTES de un .FIT de entreno (FIT «workout file», tipo 5) con el
 * SDK oficial de Garmin (`@garmin/fitsdk`), a partir de la lista de
 * `pasos-del-fit.ts`.
 *
 * SOLO EN EL SERVIDOR, y a propósito: el SDK va con la «FIT Protocol License»
 * de Garmin (no es MIT), que deja usarlo en el software propio pero no
 * redistribuir su código a terceros. Generando el fichero en la ruta
 * (`app/api/reloj/[id]/route.ts`) el SDK nunca viaja al navegador del atleta:
 * le llega el .FIT, que es solo datos del protocolo.
 *
 * El codificador escribe los campos PRINCIPALES en crudo, así que aquí van las
 * unidades del protocolo (las comprueba `fit.test.ts` leyendo el fichero con el
 * decodificador del mismo SDK, que sí aplica escalas y sub-campos):
 *
 *  · duración por tiempo en ms; por distancia en cm;
 *  · ritmo como velocidad en mm/s (`customTargetValueLow` = el lento);
 *  · potencia en W + 1000, pulso en lpm + 100 (por debajo serían % o zonas
 *    del propio reloj, que no son las de Tritones);
 *  · OJO, el largo de piscina SÍ va en metros: es un campo principal CON escala
 *    y ese el codificador la deshace él solo.
 */
import { Encoder, Profile, type FileIdMesg, type WorkoutMesg, type WorkoutStepMesg } from "@garmin/fitsdk";

import type { PasoFit } from "./pasos-del-fit";

export type DeporteFit = "running" | "cycling" | "swimming";

export interface EntradaDelFit {
  nombre: string;
  deporte: DeporteFit;
  pasos: readonly PasoFit[];
  /** Natación: largo del vaso, si el entrenador lo dijo. */
  piscinaM?: number | null;
  /** Para `time_created` y el número de serie (estable en los tests). */
  ahora?: Date;
}

/** Los relojes cortan los nombres largos; el del entreno y los de paso, cortos. */
function corto(s: string, max: number): string {
  const t = s.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
}

function objetivoCrudo(p: PasoFit): WorkoutStepMesg {
  const o = p.objetivo;
  switch (o.tipo) {
    case "ritmo":
      return {
        targetType: "speed",
        targetValue: 0,
        customTargetValueLow: Math.round(o.lentoMs * 1000),
        customTargetValueHigh: Math.round(o.rapidoMs * 1000),
      };
    case "potencia":
      return {
        targetType: "power",
        targetValue: 0,
        customTargetValueLow: o.bajoW + 1000,
        customTargetValueHigh: o.altoW + 1000,
      };
    case "pulso":
      return {
        targetType: "heartRate",
        targetValue: 0,
        customTargetValueLow: o.bajoLpm + 100,
        customTargetValueHigh: o.altoLpm + 100,
      };
    case "abierto":
      return { targetType: "open" };
  }
}

function pasoCrudo(p: PasoFit, i: number): WorkoutStepMesg {
  const d = p.duracion;
  if (d.tipo === "repetir") {
    return { messageIndex: i, durationType: "repeatUntilStepsCmplt", durationValue: d.desdePaso, targetValue: d.veces };
  }
  const duracion: WorkoutStepMesg =
    d.tipo === "tiempo"
      ? { durationType: "time", durationValue: Math.round(d.s * 1000) }
      : d.tipo === "distancia"
        ? { durationType: "distance", durationValue: Math.round(d.m * 100) }
        : { durationType: "open" };
  return {
    messageIndex: i,
    wktStepName: corto(p.nombre, 24),
    ...duracion,
    ...objetivoCrudo(p),
    intensity: p.intensidad,
    ...(p.notas ? { notes: corto(p.notas, 120) } : {}),
    ...(p.equipo ? { equipment: p.equipo } : {}),
  };
}

/** El .FIT del entreno, listo para descargar. */
export function escribirFit(e: EntradaDelFit): Uint8Array {
  const ahora = e.ahora ?? new Date();
  const enc = new Encoder();
  const fileId: FileIdMesg = {
    type: "workout",
    manufacturer: "development",
    product: 0,
    timeCreated: ahora,
    serialNumber: Math.floor(ahora.getTime() / 1000) % 0xffffffff,
  };
  const workout: WorkoutMesg = {
    wktName: corto(e.nombre, 40),
    sport: e.deporte,
    ...(e.deporte === "swimming" ? { subSport: "lapSwimming" } : {}),
    numValidSteps: e.pasos.length,
    ...(e.deporte === "swimming" && e.piscinaM && e.piscinaM > 0
      ? { poolLength: e.piscinaM, poolLengthUnit: "metric" }
      : {}),
  };
  enc.onMesg(Profile.MesgNum.FILE_ID, fileId);
  enc.onMesg(Profile.MesgNum.WORKOUT, workout);
  e.pasos.forEach((p, i) => {
    enc.onMesg(Profile.MesgNum.WORKOUT_STEP, pasoCrudo(p, i));
  });
  return enc.close();
}

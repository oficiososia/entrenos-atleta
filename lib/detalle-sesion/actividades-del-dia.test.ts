import { describe, expect, it } from "vitest";

import {
  cifrasDeLaActividad,
  filaDeActividad,
  lineaDeSinPlan,
  textosDelDescanso,
  titularDelDia,
  totalesDelDia,
  type ActividadDelDia,
} from "./actividades-del-dia";

const act = (x: Partial<ActividadDelDia> & { id: string }): ActividadDelDia => ({
  name: null,
  sport_type: "Run",
  start_date_local: "2026-12-19T08:30:00+00:00",
  distance_m: null,
  moving_time_s: null,
  average_speed_ms: null,
  average_heartrate: null,
  average_watts: null,
  has_heartrate: false,
  ...x,
});

const carrera = act({ id: "i1", name: "Carrera por la mañana", sport_type: "Run", start_date_local: "2026-12-19T08:05:00+00:00", moving_time_s: 1560, distance_m: 5000, average_speed_ms: 5000 / 1560, average_heartrate: 158, has_heartrate: true });
const bici = act({ id: "i2", name: "Ciclismo por la mañana", sport_type: "Ride", start_date_local: "2026-12-19T08:36:00+00:00", moving_time_s: 6720, distance_m: 58400, average_speed_ms: 58400 / 6720, average_heartrate: 149, average_watts: 198, has_heartrate: true });
const carrera2 = act({ id: "i3", name: "Carrera a mediodía", sport_type: "Run", start_date_local: "2026-12-19T10:34:00+00:00", moving_time_s: 3600, distance_m: 11800, average_speed_ms: 11800 / 3600, average_heartrate: 164, has_heartrate: true });

const escritas = (a: ActividadDelDia) => cifrasDeLaActividad(a).map((c) => `${c.valor} ${c.unidad}`.trim());

describe("cifrasDeLaActividad: tres como mucho, las de su disciplina", () => {
  it("carrera: tiempo, distancia y ritmo", () => {
    expect(escritas(carrera)).toEqual(["26 min", "5,0 km", "5:12 /km"]);
    expect(cifrasDeLaActividad(carrera).map((c) => c.etiqueta)).toEqual(["tiempo", "distancia", "ritmo"]);
  });

  it("bici con potenciómetro: tiempo, distancia y vatios", () => {
    expect(escritas(bici)).toEqual(["1:52 h", "58,4 km", "198 W"]);
    expect(cifrasDeLaActividad(bici)[2]!.etiqueta).toBe("potencia media");
  });

  it("bici sin potencia: la tercera es la velocidad", () => {
    expect(escritas({ ...bici, average_watts: null })).toEqual(["1:52 h", "58,4 km", "31,3 km/h"]);
  });

  it("natación: en metros y con el ritmo cada 100", () => {
    const nado = act({ id: "i4", sport_type: "Swim", moving_time_s: 2700, distance_m: 2000, average_speed_ms: 2000 / 2700 });
    expect(escritas(nado)).toEqual(["45 min", "2000 m", "2:15 /100m"]);
  });

  it("fuerza: el tiempo y el pulso; ni distancia ni ritmo", () => {
    const fuerza = act({ id: "i5", sport_type: "WeightTraining", moving_time_s: 3000, average_heartrate: 112, has_heartrate: true });
    expect(escritas(fuerza)).toEqual(["50 min", "112 bpm"]);
  });

  it("la duración sigue la regla única: horas desde 60 minutos", () => {
    // Lo que en la tarjeta vieja salía «1 h 0 min» y «1 h 52 min».
    expect(escritas(carrera2)[0]).toBe("1:00 h");
    expect(escritas(bici)[0]).toBe("1:52 h");
    expect(escritas({ ...carrera, moving_time_s: 55 * 60 })[0]).toBe("55 min");
  });

  it("sin velocidad, la tercera es el pulso; sin dato, no hay cifra", () => {
    expect(escritas({ ...carrera, average_speed_ms: null })).toEqual(["26 min", "5,0 km", "158 bpm"]);
    expect(escritas({ ...carrera, average_speed_ms: null, has_heartrate: false })).toEqual(["26 min", "5,0 km"]);
    expect(escritas(act({ id: "i6" }))).toEqual([]);
  });

  it("nunca más de tres, ni calorías ni desnivel", () => {
    for (const a of [carrera, bici, carrera2]) expect(cifrasDeLaActividad(a).length).toBeLessThanOrEqual(3);
  });
});

describe("filaDeActividad", () => {
  it("el nombre, la hora del reloj y a dónde lleva", () => {
    const f = filaDeActividad(carrera);
    expect(f.nombre).toBe("Carrera por la mañana");
    expect(f.hora).toBe("08:05");
    expect(f.disciplina).toBe("carrera");
    expect(f.href).toBe("/actividades/i1?desde=calendario");
  });

  it("sin nombre, el de su deporte; sin hora (TrainingPeaks), ninguna", () => {
    const f = filaDeActividad(act({ id: "tp-9", sport_type: "Ride", sin_hora: true, start_date_local: "2026-12-19T00:00:00+00:00" }));
    expect(f.nombre).toBe("Bici");
    expect(f.hora).toBeNull();
  });

  it("lo que lee el lector de pantalla: nombre, hora y cifras con su nombre", () => {
    expect(filaDeActividad(carrera).leido).toBe("Carrera por la mañana, 08:05. 26 min, 5,0 km, ritmo 5:12/km");
  });

  it("solo se empareja lo que llega del reloj (intervals.icu), no el historial de TrainingPeaks", () => {
    expect(filaDeActividad(carrera).emparejable).toBe(true);
    expect(filaDeActividad(act({ id: "tp-9" })).emparejable).toBe(false);
  });
});

describe("titularDelDia: dice lo que se hizo", () => {
  it("una actividad: su deporte", () => {
    expect(titularDelDia([filaDeActividad(carrera)]).titulo).toBe("Carrera");
    expect(titularDelDia([filaDeActividad(bici)]).titulo).toBe("Bici");
    expect(titularDelDia([filaDeActividad(act({ id: "i5", sport_type: "WeightTraining" }))]).titulo).toBe("Fuerza");
  });

  it("dos distintas: las dos, como el encadenado", () => {
    expect(titularDelDia([bici, carrera2].map(filaDeActividad)).titulo).toBe("Bici + Carrera");
  });

  it("dos iguales o tres: cuántas", () => {
    expect(titularDelDia([carrera, carrera2].map(filaDeActividad)).titulo).toBe("2 actividades");
    expect(titularDelDia([carrera, bici, carrera2].map(filaDeActividad)).titulo).toBe("3 actividades");
  });

  it("los iconos: los deportes distintos, en su orden, dos como mucho", () => {
    expect(titularDelDia([carrera, bici, carrera2].map(filaDeActividad)).iconos.map((i) => i.disciplina)).toEqual(["carrera", "ciclismo"]);
    expect(titularDelDia([carrera].map(filaDeActividad)).iconos).toHaveLength(1);
  });
});

describe("totalesDelDia", () => {
  it("con una sola actividad no hay nada que sumar", () => {
    expect(totalesDelDia([carrera])).toEqual([]);
  });

  it("con varias: el tiempo y la distancia de todo", () => {
    expect(totalesDelDia([carrera, bici, carrera2])).toEqual([
      { etiqueta: "Tiempo", valor: "3:18", unidad: "h" },
      { etiqueta: "Distancia", valor: "75,2", unidad: "km" },
    ]);
  });

  it("lo que no tiene dato no cuenta ni inventa un cero", () => {
    const fuerza = act({ id: "i5", sport_type: "WeightTraining", moving_time_s: 3000 });
    expect(totalesDelDia([fuerza, act({ id: "i7", sport_type: "Yoga", moving_time_s: 1800 })])).toEqual([
      { etiqueta: "Tiempo", valor: "1:20", unidad: "h" },
    ]);
  });
});

describe("textosDelDescanso: solo lo que la app cumple", () => {
  const HOY = "2026-12-26";

  it("hoy y antes, que se puede subir la actividad", () => {
    expect(textosDelDescanso(HOY, HOY)).toEqual({
      titulo: "No hay entreno planificado hoy",
      detalle: "Si entrenas por tu cuenta, sube aquí la actividad.",
    });
    expect(textosDelDescanso("2026-12-24", HOY)).toEqual({
      titulo: "No había entreno planificado este día",
      detalle: "Si entrenaste por tu cuenta, sube aquí la actividad.",
    });
  });

  it("un día por llegar, solo que no hay nada planificado: sin detalle no hay botón de subir", () => {
    expect(textosDelDescanso("2026-12-27", HOY)).toEqual({ titulo: "No hay nada planificado para este día", detalle: null });
  });

  it("ninguno promete que la actividad llegue sola del reloj, ni lleva raya", () => {
    for (const fecha of ["2026-12-24", HOY, "2026-12-27"]) {
      const { titulo, detalle } = textosDelDescanso(fecha, HOY);
      expect(`${titulo} ${detalle ?? ""}`).not.toMatch(/reloj|aparecer|sol[ao]s?\b|[–—]/i);
    }
  });
});

describe("lineaDeSinPlan: una línea, sin raya", () => {
  it("en pasado para un día que ya fue y en presente para hoy", () => {
    expect(lineaDeSinPlan("2026-12-19", "2026-12-25")).toBe("No había entreno planificado este día.");
    expect(lineaDeSinPlan("2026-12-25", "2026-12-25")).toBe("No hay entreno planificado hoy.");
  });
});

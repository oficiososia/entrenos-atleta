import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateRawSync, gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";

const UMBRALES = { ftpWatts: 250, thresholdHr: 170 as number | null, maxHr: 190 as number | null, thresholdPaceSPerKm: 270, cssSwimSPer100m: 100 };
const umbrales = vi.hoisted(() => ({ actuales: null as unknown }));
vi.mock("../metrics-sql", () => ({ getUmbralesPorFecha: vi.fn(async () => () => umbrales.actuales) }));
const segmentos = vi.hoisted(() => ({ detectar: vi.fn(async () => 0) }));
vi.mock("@/lib/segmentos/al-llegar", () => ({ detectarAlLlegar: segmentos.detectar }));

import { esIdIntervals } from "../fusion";
import { baseDeMentira, type BaseDeMentira, type Fila } from "./__fixtures__/base-de-mentira";
import { bytesDelFit, fitDelZip, nombreAceptado } from "./desempaquetar";
import { FitNoValido } from "./leer-fit";
import { reconciliarSubidas } from "./reconciliar";
import { esIdDeSubida, FUENTE_SUBIDA, guardarSubida, huellaDelFit, idDeSubida, prepararSubida, type TramoGuardado } from "./subida";

const fixture = (n: string) => new Uint8Array(readFileSync(path.join(__dirname, "__fixtures__", n)));
const ATLETA = "00000000-0000-4000-8000-000000000001";
const OTRO = "00000000-0000-4000-8000-000000000002";
const SESION = "11111111-1111-4111-8111-111111111111";
const SESION_AJENA = "22222222-2222-4222-8222-222222222222";

const sesion = (id: string, dia: string, code: string, nombre: string, athlete_id = ATLETA): Fila => ({
  id,
  scheduled_date: dia,
  status: "planned",
  athlete_id,
  workouts: { workout_blocks: { disciplines: { code } } },
  workout_sessions: { name: nombre, disciplines: { code } },
});

let bd: BaseDeMentira;
beforeEach(() => {
  umbrales.actuales = UMBRALES;
  segmentos.detectar.mockClear();
  bd = baseDeMentira({ workout_assignments: [sesion(SESION, "2026-12-20", "ciclismo", "Series 4×5'")] });
});

async function guardar(fichero: string | Uint8Array, opciones?: { asignacionId?: string }, atleta = ATLETA): Promise<TramoGuardado[]> {
  const r = await guardarSubida(bd.cliente, atleta, typeof fichero === "string" ? fixture(fichero) : fichero, opciones);
  if (!r.ok) throw new Error(r.mensaje);
  return r.tramos;
}
const actividades = () => bd.t.intervals_activities;
const detalle = (id: string) => bd.t.intervals_activity_details.find((d) => d.activity_id === id)!;
/** La salida de `bici-potencia.fit`, como la deja la traída de intervals.icu. */
const importada = (x: Fila = {}): Fila => ({
  id: "i987654321",
  athlete_id: ATLETA,
  source: "GARMIN_CONNECT",
  type: "Ride",
  name: "Vuelta por el Iregua",
  start_date: "2026-12-20T09:00:00+00:00",
  start_date_local: "2026-12-20T10:00:00+00:00",
  moving_time_s: 3590,
  elapsed_time_s: 3720,
  manual_pair: false,
  matched_assignment_id: null,
  ...x,
});

/* ----------------------------------------------------------------- tests --- */

describe("idDeSubida", () => {
  it("pasa por esIdIntervals, no se cruza con los de intervals.icu y es siempre el mismo", () => {
    const id = idDeSubida(ATLETA, "sha256:abc");
    expect(id).toMatch(/^i\d{16}$/);
    expect(esIdIntervals(id)).toBe(true);
    expect(esIdDeSubida(id)).toBe(true);
    expect(esIdDeSubida("i123456789")).toBe(false);
    expect(Number.isSafeInteger(Number(id.slice(1)))).toBe(true);
    expect(idDeSubida(ATLETA, "sha256:abc")).toBe(id);
    expect(idDeSubida(OTRO, "sha256:abc")).not.toBe(id);
    expect(idDeSubida(ATLETA, "sha256:abc#2")).not.toBe(id);
  });
});

describe("prepararSubida", () => {
  it("vista previa: lo leído, el TSS y la sesión del día, sin escribir nada", async () => {
    const { tramos } = await prepararSubida(bd.cliente, ATLETA, fixture("bici-potencia.fit"));
    expect(tramos).toHaveLength(1);
    const [v] = tramos;
    expect(v.actividad.sportType).toBe("Ride");
    expect("streams" in v.actividad).toBe(false); // ni los streams ni las vueltas viajan al navegador
    expect("vueltas" in v.actividad).toBe(false);
    expect(v.carga.basis).toBe("power");
    expect(v.carga.tss).toBeGreaterThan(60);
    expect(v.duplicada).toBeNull();
    expect(v.sesiones).toEqual([{ id: SESION, titulo: "Series 4×5'", disciplina: "ciclismo", ocupada: false }]);
    expect(bd.escrituras()).toEqual([]);
  });

  it("el triatlón: sus tres deportes; la piscina: cuántos largos", async () => {
    const tri = await prepararSubida(bd.cliente, ATLETA, fixture("triatlon.fit"));
    expect(tri.tramos.map((t) => t.actividad.sportType)).toEqual(["OpenWaterSwim", "Ride", "Run"]);
    const pis = await prepararSubida(bd.cliente, ATLETA, fixture("piscina-largos.fit"));
    expect(pis.tramos[0]).toMatchObject({ largos: 16, actividad: { piscinaM: 25 } });
  });
});

describe("guardarSubida · lo que se guarda", () => {
  it("como una de intervals.icu, con su fuente, su carga y sus streams; la base la casa", async () => {
    const [r] = await guardar("bici-potencia.fit");
    expect(r).toMatchObject({ estado: "guardada", incompleta: false, emparejadaCon: { id: SESION, titulo: "Series 4×5'" } });
    expect(esIdDeSubida(r.id)).toBe(true);
    const fila = bd.escrituras("insert")[0].valor;
    expect(fila).toMatchObject({
      id: r.id,
      athlete_id: ATLETA,
      source: FUENTE_SUBIDA,
      external_id: huellaDelFit(fixture("bici-potencia.fit")),
      type: "Ride",
      start_date_local: "2026-12-20T10:00:00",
      moving_time_s: 3600,
      carga_base: "power·streams",
      carga_motivo: null,
    });
    expect(fila.tss).toBe(r.carga.tss);
    expect(fila.manual_pair).toBeUndefined(); // la casa la base, no a mano
    expect((detalle(r.id).streams as { sampled_at_s: number[] }).sampled_at_s.length).toBe(3600);
  });

  it("el RECORRIDO, en la misma tabla que el de intervals.icu, y se buscan sus segmentos", async () => {
    const [r] = await guardar("bici-potencia.fit");
    expect(bd.t.actividad_trazas).toHaveLength(1);
    expect(bd.t.actividad_trazas[0]).toMatchObject({ actividad_id: r.id, athlete_id: ATLETA, version: 1 });
    expect(String(bd.t.actividad_trazas[0].polilinea).length).toBeGreaterThan(50);
    expect(segmentos.detectar).toHaveBeenCalledWith(bd.cliente, r.id);
  });

  it("sin GPS no hay recorrido ni segmentos que buscar", async () => {
    await guardar("carrera-pulso.fit");
    expect(bd.t.actividad_trazas).toHaveLength(0);
    expect(segmentos.detectar).not.toHaveBeenCalled();
  });

  it("las ZONAS: 5 de pulso y 7 de potencia, y suman lo que duró", async () => {
    const [r] = await guardar("bici-potencia.fit");
    const d = detalle(r.id) as { hr_zone_buckets: { time: number }[]; power_zone_buckets: { time: number }[] };
    const suma = (z: { time: number }[]) => z.reduce((s, b) => s + b.time, 0);
    expect(d.hr_zone_buckets).toHaveLength(5);
    expect(d.power_zone_buckets).toHaveLength(7);
    expect(suma(d.hr_zone_buckets)).toBe(3600);
    expect(suma(d.power_zone_buckets)).toBe(3600);
    expect(d.power_zone_buckets[4].time).toBe(900); // 3 × 5 min a 280 W con FTP 250: Z5
  });

  it("a pie, solo las de pulso; sin umbral, del máximo y el sexo; sin nada, ninguna", async () => {
    const [r] = await guardar("carrera-pulso.fit");
    expect(detalle(r.id).hr_zone_buckets).toHaveLength(5);
    expect(detalle(r.id).power_zone_buckets).toBeNull();

    umbrales.actuales = { ...UMBRALES, thresholdHr: null };
    bd = baseDeMentira({ athletes: [{ id: ATLETA, gender: "mujer" }] });
    const [m] = await guardar("carrera-pulso.fit");
    expect((detalle(m.id).hr_zone_buckets as { min: number }[])[4].min).toBe(174); // 190 × 0,917

    umbrales.actuales = { ...UMBRALES, thresholdHr: null, maxHr: null };
    bd = baseDeMentira({});
    const [n] = await guardar("carrera-pulso.fit");
    expect(detalle(n.id).hr_zone_buckets).toBeNull();
  });

  it("la PISCINA: lo que mide y las vueltas con sus largos", async () => {
    const [r] = await guardar("piscina-largos.fit");
    expect(actividades()[0]).toMatchObject({ id: r.id, type: "Swim", pool_length: 25, distance_m: 400 });
    const laps = detalle(r.id).laps as { lengths: unknown[] }[];
    expect(laps.map((l) => l.lengths.length)).toEqual([8, 1, 4, 1, 4]);
  });

  it("el TRIATLÓN: una actividad por deporte, cada una con su recorrido y su huella", async () => {
    const r = await guardar("triatlon.fit");
    expect(r.map((t) => [t.sportType, t.estado])).toEqual([["OpenWaterSwim", "guardada"], ["Ride", "guardada"], ["Run", "guardada"]]);
    expect(new Set(r.map((t) => t.id)).size).toBe(3);
    expect(actividades().map((f) => String(f.external_id).slice(-2))).toEqual(["#1", "#2", "#3"]);
    expect(bd.t.actividad_trazas).toHaveLength(3);
  });

  it("si falla su detalle, la actividad queda y se dice; repetir la completa sin crear otra", async () => {
    bd.fallar("intervals_activity_details", "upsert");
    const [r] = await guardar("bici-potencia.fit");
    expect(r).toMatchObject({ estado: "guardada", incompleta: true });
    bd.arreglar();
    const [r2] = await guardar("bici-potencia.fit");
    expect(r2).toMatchObject({ id: r.id, estado: "completada", incompleta: false, anadido: ["series", "recorrido", "zonas"] });
    expect(actividades()).toHaveLength(1);
    expect(bd.t.actividad_trazas).toHaveLength(1);
  });

  it("si no se puede escribir la fila, es un error y no queda nada", async () => {
    bd.fallar("intervals_activities", "insert");
    expect(await guardarSubida(bd.cliente, ATLETA, fixture("bici-potencia.fit"))).toMatchObject({ ok: false });
    expect(actividades()).toHaveLength(0);
  });
});

describe("guardarSubida · con qué sesión casa", () => {
  it("subida desde una sesión de ese día: se casa a mano con ella", async () => {
    const [r] = await guardar("bici-potencia.fit", { asignacionId: SESION });
    expect(actividades()[0]).toMatchObject({ matched_assignment_id: SESION, manual_pair: true });
    expect(r.emparejadaCon?.id).toBe(SESION);
  });

  it("subida desde una sesión de OTRO día: no se fuerza el casado", async () => {
    await guardar("carrera-pulso.fit", { asignacionId: SESION });
    expect(bd.escrituras("insert")[0].valor.manual_pair).toBeUndefined();
  });

  it("la sesión de OTRO atleta no vale, aunque sea de ese día", async () => {
    bd.t.workout_assignments.push(sesion(SESION_AJENA, "2026-12-19", "carrera", "Rodaje de otro", OTRO));
    const [r] = await guardar("carrera-pulso.fit", { asignacionId: SESION_AJENA });
    expect(bd.escrituras("insert")[0].valor).not.toHaveProperty("matched_assignment_id");
    expect(r.emparejadaCon).toBeNull();
  });

  it("un triatlón subido desde la sesión de bici: solo el tramo de bici", async () => {
    bd.t.workout_assignments.push(sesion("33333333-3333-4333-8333-333333333333", "2026-12-13", "ciclismo", "Bici del triatlón"));
    await guardar("triatlon.fit", { asignacionId: "33333333-3333-4333-8333-333333333333" });
    expect(actividades().map((f) => f.manual_pair ?? false)).toEqual([false, true, false]);
  });
});

describe("sin duplicados", () => {
  it("el mismo fichero dos veces: ya estaba, y no escribe nada", async () => {
    const [r1] = await guardar("bici-potencia.fit");
    const antes = bd.escrituras().length;
    const v = await prepararSubida(bd.cliente, ATLETA, fixture("bici-potencia.fit"));
    expect(v.tramos[0].duplicada).toEqual({ id: r1.id, mismoFichero: true, falta: [] });
    const [r2] = await guardar("bici-potencia.fit");
    expect(r2).toMatchObject({ id: r1.id, estado: "ya_estaba", anadido: [], emparejadaCon: { id: SESION } });
    expect(bd.escrituras().length).toBe(antes);
  });

  it("el mismo triatlón dos veces: siguen siendo tres", async () => {
    await guardar("triatlon.fit");
    expect((await guardar("triatlon.fit")).map((t) => t.estado)).toEqual(["ya_estaba", "ya_estaba", "ya_estaba"]);
    expect(actividades()).toHaveLength(3);
  });

  it("dos peticiones a la vez: la segunda choca con el id y no crea otra", async () => {
    const [r] = await guardar("bici-potencia.fit");
    bd.noVerEnLaPrimeraLectura(r.id);
    const [r2] = await guardar("bici-potencia.fit");
    expect(r2).toMatchObject({ id: r.id, estado: "ya_estaba" });
    expect(actividades()).toHaveLength(1);
  });

  it("el mismo fichero de otro atleta es otra actividad, y no toca la del primero", async () => {
    const [r1] = await guardar("bici-potencia.fit");
    const copia = structuredClone(actividades()[0]);
    const [r2] = await guardar("bici-potencia.fit", undefined, OTRO);
    expect(r2.estado).toBe("guardada");
    expect(r2.id).not.toBe(r1.id);
    expect(actividades()[0]).toEqual(copia);
  });

  it("IMPORTADA y luego SUBIDA: no se crea otra; se le añade lo que le falta y no se pisa nada", async () => {
    bd.t.intervals_activities.push(importada({ average_watts: 190, tss: 74 }));
    bd.t.intervals_activity_details.push({ activity_id: "i987654321", hr_zone_buckets: [{ min: 0, max: 130, time: 10 }], laps: [{ lap_index: 1 }], streams: { bucket_s: 1 }, power_zone_buckets: null });
    const v = await prepararSubida(bd.cliente, ATLETA, fixture("bici-potencia.fit"));
    expect(v.tramos[0].duplicada).toEqual({ id: "i987654321", mismoFichero: false, falta: ["recorrido", "zonas"] });
    const [r] = await guardar("bici-potencia.fit");
    expect(r).toMatchObject({ id: "i987654321", estado: "completada", anadido: ["recorrido", "zonas"] });
    expect(actividades()).toHaveLength(1);
    expect(actividades()[0]).toMatchObject({ name: "Vuelta por el Iregua", average_watts: 190, tss: 74, source: "GARMIN_CONNECT", moving_time_s: 3590 });
    expect(actividades()[0].max_watts).toBeGreaterThan(200); // esto sí le faltaba
    expect(detalle(r.id)).toMatchObject({ hr_zone_buckets: [{ min: 0, max: 130, time: 10 }], laps: [{ lap_index: 1 }] });
    expect(detalle(r.id).power_zone_buckets).toHaveLength(7);
    expect(bd.t.actividad_trazas).toHaveLength(1);
    // Y ya no le falta nada.
    expect((await guardar("bici-potencia.fit"))[0].estado).toBe("ya_estaba");
  });

  it("subida desde una sesión, con la salida ya importada y suelta: se casa con esa sesión", async () => {
    bd.t.intervals_activities.push(importada());
    const [r] = await guardar("bici-potencia.fit", { asignacionId: SESION });
    expect(r).toMatchObject({ id: "i987654321", estado: "completada", emparejadaCon: { id: SESION } });
    expect(actividades()[0]).toMatchObject({ matched_assignment_id: SESION, manual_pair: true });
  });
});

describe("SUBIDA y luego IMPORTADA (reconciliarSubidas)", () => {
  const AHORA = Date.parse("2026-12-27T12:00:00Z");
  const reconciliar = (atleta = ATLETA) => reconciliarSubidas(bd.cliente, atleta, AHORA);

  it("queda una, la importada, con el recorrido, las series, las zonas, la carga y la sesión de la subida", async () => {
    const [r] = await guardar("bici-potencia.fit");
    bd.t.intervals_activities.push(importada());
    expect(await reconciliar()).toBe(1);
    expect(actividades()).toHaveLength(1);
    expect(actividades()[0]).toMatchObject({ id: "i987654321", name: "Vuelta por el Iregua", matched_assignment_id: SESION, manual_pair: false, tss: r.carga.tss });
    expect(bd.t.intervals_activity_details.map((d) => d.activity_id)).toEqual(["i987654321"]);
    expect(detalle("i987654321").hr_zone_buckets).toHaveLength(5);
    expect(bd.t.actividad_trazas.map((t) => t.actividad_id)).toEqual(["i987654321"]);
    expect(segmentos.detectar).toHaveBeenLastCalledWith(bd.cliente, "i987654321");
    expect(await reconciliar()).toBe(0); // y otra vez, nada
  });

  it("primero copia y enlaza, y solo entonces quita: la sesión nunca se queda sin actividad", async () => {
    await guardar("bici-potencia.fit");
    bd.t.intervals_activities.push(importada());
    const n = bd.escrituras().length;
    await reconciliar();
    const ops = bd.escrituras().slice(n).map((e) => `${e.op} ${e.tabla}`);
    expect(ops.indexOf("delete intervals_activities")).toBe(ops.length - 1);
    expect(ops.lastIndexOf("update intervals_activities")).toBeLessThan(ops.indexOf("delete actividad_trazas"));
  });

  it("si algo falla al copiar, la subida se queda como estaba y se repite", async () => {
    await guardar("bici-potencia.fit");
    bd.t.intervals_activities.push(importada());
    bd.fallar("intervals_activity_details", "upsert");
    expect(await reconciliar()).toBe(0);
    expect(actividades()).toHaveLength(2);
    bd.arreglar();
    expect(await reconciliar()).toBe(1);
    expect(detalle("i987654321").streams).toBeTruthy();
  });

  it("manda lo elegido a mano en cualquiera de las dos", async () => {
    await guardar("bici-potencia.fit", { asignacionId: SESION });
    bd.t.intervals_activities.push(importada({ matched_assignment_id: "otra" }));
    await reconciliar();
    expect(actividades()[0]).toMatchObject({ matched_assignment_id: SESION, manual_pair: true });
  });

  it("los tres tramos de un triatlón casan con los suyos", async () => {
    await guardar("triatlon.fit");
    const deIcu = actividades().map((f, i) => ({ ...f, id: `i50${i}`, source: "GARMIN_CONNECT", external_id: `g${i}`, type: f.type === "OpenWaterSwim" ? "Swim" : f.type }));
    bd.t.intervals_activities.push(...deIcu);
    expect(await reconciliar()).toBe(3);
    expect(actividades().map((f) => f.id)).toEqual(["i500", "i501", "i502"]);
  });

  it("otra salida del mismo día y las de otro atleta no se tocan", async () => {
    await guardar("bici-potencia.fit");
    bd.t.intervals_activities.push(
      importada({ start_date: "2026-12-20T16:00:00Z", start_date_local: "2026-12-20T17:00:00Z" }),
      importada({ id: "i2", athlete_id: OTRO }),
    );
    expect(await reconciliar()).toBe(0);
    expect(await reconciliar(OTRO)).toBe(0);
    expect(actividades()).toHaveLength(3);
  });

  it("suelta y con aplausos o comentarios del grupo: no se quita (van con su id)", async () => {
    bd = baseDeMentira({});
    await guardar("bici-potencia.fit");
    bd.t.intervals_activities.push(importada());
    bd.rpc.grupo_aplausos_de = () => ({ data: [{ n: 2, nombres: [] }], error: null });
    expect(await reconciliar()).toBe(0);
    bd.rpc.grupo_aplausos_de = () => ({ data: null, error: { code: "42501", message: "no" } });
    bd.rpc.grupo_comentarios_de = () => ({ data: [], error: null });
    expect(await reconciliar()).toBe(1);
  });
});

describe("desempaquetar", () => {
  /** Un ZIP de verdad con un fichero, escrito a mano (deflate). */
  function zipCon(nombre: string, datos: Uint8Array): Uint8Array {
    const n = new TextEncoder().encode(nombre);
    const comp = deflateRawSync(datos);
    const local = new Uint8Array(30 + n.length + comp.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(18, comp.length, true);
    lv.setUint32(22, datos.length, true);
    lv.setUint16(26, n.length, true);
    local.set(n, 30);
    local.set(comp, 30 + n.length);
    const central = new Uint8Array(46 + n.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(20, comp.length, true);
    cv.setUint32(24, datos.length, true);
    cv.setUint16(28, n.length, true);
    cv.setUint32(42, 0, true);
    central.set(n, 46);
    const fin = new Uint8Array(22);
    const fv = new DataView(fin.buffer);
    fv.setUint32(0, 0x06054b50, true);
    fv.setUint16(8, 1, true);
    fv.setUint16(10, 1, true);
    fv.setUint32(12, central.length, true);
    fv.setUint32(16, local.length, true);
    const out = new Uint8Array(local.length + central.length + fin.length);
    out.set(local, 0);
    out.set(central, local.length);
    out.set(fin, local.length + central.length);
    return out;
  }

  it("el .zip de Garmin Connect, un .fit.gz y un .fit dan los mismos bytes", () => {
    const fit = fixture("carrera-pulso.fit");
    expect(bytesDelFit(zipCon("21734567890_ACTIVITY.fit", fit))).toEqual(fit);
    expect(bytesDelFit(new Uint8Array(gzipSync(fit)))).toEqual(fit);
    expect(bytesDelFit(fit)).toBe(fit);
  });

  it("un zip con varias actividades no se sube a medias: se dice qué hacer", () => {
    const fit = fixture("natacion-piscina.fit");
    const uno = zipCon("a.fit", fit);
    // Dos entradas en el directorio central que apuntan al mismo fichero.
    const v = new DataView(uno.buffer);
    const central = v.getUint32(uno.length - 22 + 16, true);
    const entrada = uno.slice(central, uno.length - 22);
    const dos = new Uint8Array(uno.length + entrada.length);
    dos.set(uno.slice(0, uno.length - 22));
    dos.set(entrada, uno.length - 22);
    dos.set(uno.slice(uno.length - 22), uno.length - 22 + entrada.length);
    const w = new DataView(dos.buffer);
    w.setUint16(dos.length - 22 + 8, 2, true);
    w.setUint16(dos.length - 22 + 10, 2, true);
    let motivo = "";
    try {
      fitDelZip(dos);
    } catch (e) {
      motivo = (e as FitNoValido).motivo;
    }
    expect(motivo).toBe("zip_con_varias");
  });

  it("un zip sin .fit dentro no vale", () => {
    expect(() => fitDelZip(zipCon("leeme.txt", new TextEncoder().encode("hola")))).toThrow(FitNoValido);
  });

  it("nombres aceptados", () => {
    expect(nombreAceptado("Carrera.FIT")).toBe(true);
    expect(nombreAceptado("21734567890.zip")).toBe(true);
    expect(nombreAceptado("a.fit.gz")).toBe(true);
    expect(nombreAceptado("ruta.gpx")).toBe(false);
  });
});

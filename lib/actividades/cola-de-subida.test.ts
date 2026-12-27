import { afterEach, describe, expect, it, vi } from "vitest";

import {
  archivoDeLaSesion,
  guardarArchivo,
  hayQueGuardar,
  leerArchivo,
  nuevosArchivos,
  quedaAlgo,
  resumenDeLaCola,
  TOPE_ARCHIVOS,
  TOPE_BYTES,
  type ArchivoSubido,
  type EstadoDeArchivo,
} from "./cola-de-subida";
import type { TramoGuardado, TramoPrevio, VistaPrevia } from "./fit/subida";

const fit = (nombre: string, bytes = 10) => new File([new Uint8Array(bytes)], nombre, { lastModified: 1 });
const tramo = (x: Partial<TramoPrevio> = {}, movingTimeS = 3600) =>
  ({ actividad: { sportType: "Ride", movingTimeS }, largos: 0, duplicada: null, sesiones: [], ...x }) as unknown as TramoPrevio;
const vista = (...tramos: TramoPrevio[]): VistaPrevia => ({ tramos: tramos.length ? tramos : [tramo()] });
const archivo = (clave: string, estado: EstadoDeArchivo): ArchivoSubido => ({ clave, nombre: clave, archivo: fit(clave), estado });
const responde = (status: number, cuerpo: unknown, x = {}) => ({ ok: status < 400, status, redirected: false, json: async () => cuerpo, ...x });

afterEach(() => vi.unstubAllGlobals());

describe("leer y guardar un archivo", () => {
  it("varios con uno dañado y uno sin conexión: cada uno queda como le toca y ninguno para a los demás", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, { body }: { body: FormData }) => {
      const { name } = body.get("fichero") as File;
      if (name === "roto.fit") return responde(422, { ok: false, error: "Está dañado." });
      if (name === "sin-red.fit") throw new TypeError("Failed to fetch");
      return responde(200, { ok: true, vista: vista() });
    }));
    const estados = [];
    for (const n of ["a.fit", "roto.fit", "sin-red.fit", "b.zip"]) estados.push(await leerArchivo(fit(n)));
    expect(estados.map((e) => e.paso)).toEqual(["lista", "no_vale", "fallo", "lista"]);
    expect(estados[1]).toMatchObject({ error: "Está dañado." });
    expect(estados[2]).toMatchObject({ vista: null, error: expect.stringContaining("reinténtalo") });
  });

  it("lo que no es un .fit o pesa de más no se envía", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect((await leerArchivo(fit("foto.jpg"))).paso).toBe("no_vale");
    expect(await leerArchivo(fit("largo.fit", TOPE_BYTES + 1))).toMatchObject({ paso: "no_vale", error: expect.stringContaining("4 MB") });
    expect(f).not.toHaveBeenCalled();
  });

  it("si falla guardar, se queda con su vista para repetirlo; y repetido, guardado", async () => {
    const f = vi.fn().mockResolvedValueOnce(responde(500, { ok: false, error: "No hemos podido guardarla. Reinténtalo." })).mockResolvedValueOnce(responde(200, { ok: true, tramos: [{ id: "i1" }] }));
    vi.stubGlobal("fetch", f);
    const v = vista();
    const a = fit("a.fit");
    expect(await guardarArchivo(a, v, "sesion-1")).toMatchObject({ paso: "fallo", vista: v });
    expect(await guardarArchivo(a, v, "sesion-1")).toMatchObject({ paso: "guardada", tramos: [{ id: "i1" }] });
    expect((f.mock.calls[1][1].body as FormData).get("asignacion")).toBe("sesion-1");
  });

  it("sin sesión (acaba en /login) y con el corte de Vercel (413 sin JSON), lo dice", async () => {
    const f = vi.fn().mockResolvedValueOnce(responde(200, null, { redirected: true })).mockResolvedValueOnce(responde(413, null, { json: async () => { throw new Error("no es JSON"); } }));
    vi.stubGlobal("fetch", f);
    expect(await leerArchivo(fit("a.fit"))).toMatchObject({ paso: "fallo", error: expect.stringContaining("sesión ha caducado") });
    expect(await leerArchivo(fit("a.fit"))).toMatchObject({ paso: "no_vale", error: expect.stringContaining("demasiado grande") });
  });
});

describe("la lista", () => {
  it("no repite el mismo archivo y se queda en el tope", () => {
    const { nuevos } = nuevosArchivos([], [fit("a.fit"), fit("a.fit"), fit("b.fit")]);
    expect(nuevos.map((n) => n.nombre)).toEqual(["a.fit", "b.fit"]);
    expect(nuevosArchivos(nuevos, [fit("a.fit")]).nuevos).toEqual([]);
    const muchos = Array.from({ length: TOPE_ARCHIVOS + 3 }, (_, i) => fit(`${i}.fit`));
    expect(nuevosArchivos([], muchos)).toMatchObject({ sobran: 3, nuevos: { length: TOPE_ARCHIVOS } });
  });

  it("lo que ya está y completo no se guarda; con algo que añadir, sí", () => {
    const dup = (falta: string[]) => vista(tramo({ duplicada: { id: "i1", mismoFichero: false, falta } as TramoPrevio["duplicada"] }));
    expect(hayQueGuardar(dup([]))).toBe(false);
    expect(hayQueGuardar(dup(["recorrido"]))).toBe(true);
    expect(hayQueGuardar(vista())).toBe(true);
  });

  it("desde una sesión, solo el más largo de los de esa sesión se casa con ella", () => {
    const s = [{ id: "s1", titulo: "Bici", disciplina: "ciclismo", ocupada: false }];
    const de = (clave: string, v: VistaPrevia) => archivo(clave, { paso: "lista", vista: v });
    const varios = [de("corto", vista(tramo({ sesiones: s }, 600))), de("largo", vista(tramo({ sesiones: s }, 3600))), de("otro", vista(tramo({}, 9000)))];
    expect(archivoDeLaSesion(varios, "s1")).toBe("largo");
    expect(archivoDeLaSesion(varios, undefined)).toBeNull();
    expect(archivoDeLaSesion([varios[2]], "s1")).toBe("otro"); // uno solo: lo decide el servidor
  });

  it("el resumen y si queda algo por hacer", () => {
    const ya = vista(tramo({ duplicada: { id: "i1", mismoFichero: true, falta: [] } }));
    const g = (estado: TramoGuardado["estado"]) => ({ paso: "guardada", vista: vista(), tramos: [{ estado }] }) as unknown as EstadoDeArchivo;
    expect(resumenDeLaCola([archivo("a", { paso: "lista", vista: vista() }), archivo("b", { paso: "leyendo" }), archivo("c", { paso: "espera" })])).toBe("Leyendo 2 de 3");
    const acabada = [archivo("a", g("guardada")), archivo("b", g("completada")), archivo("c", { paso: "lista", vista: ya }), archivo("d", { paso: "no_vale", error: "" })];
    expect(resumenDeLaCola(acabada)).toBe("2 guardadas, 1 ya estaba, 1 no vale");
    expect(quedaAlgo(acabada)).toBe(false);
    expect(quedaAlgo([...acabada, archivo("e", { paso: "fallo", error: "", vista: null })])).toBe(true);
  });
});

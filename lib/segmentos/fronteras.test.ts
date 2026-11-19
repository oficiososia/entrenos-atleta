/**
 * LAS FRONTERAS DE «MIS SEGMENTOS», comprobadas sobre el código
 * (`docs/specs/mis-rutas/MIS-SEGMENTOS.md` §2.3 y §6, entrenos-online):
 *
 *   · NADA DE ESTO VA AL GRUPO: ningún fichero del grupo (`lib/grupo-social/`,
 *     `lib/grupo-chat/`, sus componentes y sus pantallas) nombra las tablas de
 *     segmentos ni importa `lib/segmentos/`;
 *   · MEDIR LO PASADO, NO RECOMENDAR LO FUTURO: `lib/segmentos/` no importa
 *     nada de lo que elige o adapta un entreno (`lib/rutas/exigencia`,
 *     `lib/rutas/sesion-de-hoy`, `lib/planning/`, `lib/workouts/`), y «Dónde
 *     entrenar» no importa `lib/segmentos/`. Casar un segmento con el entreno
 *     de hoy queda fuera hasta una revisión legal;
 *   · LAS PANTALLAS SOLO LEEN: las páginas de `/rutas/segmentos` no importan el
 *     detector ni la búsqueda; medir es cosa de las actions y de la llegada de
 *     una actividad.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const RAIZ = path.resolve(__dirname, "../..");

function ficheros(carpeta: string): string[] {
  const dir = path.join(RAIZ, carpeta);
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) out.push(...ficheros(path.join(carpeta, nombre)));
    else if (/\.(ts|tsx)$/.test(nombre)) out.push(path.join(carpeta, nombre));
  }
  return out;
}

const leer = (f: string) => readFileSync(path.join(RAIZ, f), "utf8");
const esTest = (f: string) => /\.test\.tsx?$/.test(f);
/** Lo que un fichero importa (`from "…"` e `import("…")`). */
const importa = (texto: string): string[] => [...texto.matchAll(/(?:from\s+|import\(\s*)["']([^"']+)["']/g)].map((m) => m[1]);

describe("nada de «Mis segmentos» va al grupo", () => {
  const DEL_GRUPO = ["lib/grupo-social", "lib/grupo-chat", "components/grupo-social", "components/grupo-chat", "app/(app)/grupo"];
  it("ningún fichero del grupo nombra sus tablas ni importa su código", () => {
    const todos = DEL_GRUPO.flatMap(ficheros);
    expect(todos.length).toBeGreaterThan(20);
    const culpables = todos.filter((f) => {
      const texto = leer(f);
      return /segmento_pasos|["'`]segmentos["'`]|lib\/segmentos|components\/segmentos/.test(texto);
    });
    expect(culpables).toEqual([]);
  });
});

describe("medir lo pasado, no recomendar lo futuro", () => {
  const PROHIBIDO = [/^@\/lib\/rutas\/exigencia/, /^@\/lib\/rutas\/sesion-de-hoy/, /^@\/lib\/planning\//, /^@\/lib\/workouts\//, /^@\/lib\/ai\//];
  it("`lib/segmentos/` y sus pantallas no importan nada de lo que elige o adapta un entreno", () => {
    const todos = [...ficheros("lib/segmentos"), ...ficheros("components/segmentos"), ...ficheros("app/(app)/rutas/segmentos")];
    expect(todos.length).toBeGreaterThan(10);
    const culpables = todos.flatMap((f) => importa(leer(f)).filter((i) => PROHIBIDO.some((p) => p.test(i))).map((i) => `${f} → ${i}`));
    expect(culpables).toEqual([]);
  });

  it("«Dónde entrenar» y la sesión de hoy no importan `lib/segmentos/`", () => {
    const todos = [...ficheros("app/(app)/donde-entrenar"), ...ficheros("lib/instalaciones"), ...ficheros("components/hoy"), "lib/rutas/exigencia.ts", "lib/rutas/sesion-de-hoy.ts", "lib/rutas/bucles.ts"].filter(
      (f) => existsSync(path.join(RAIZ, f)),
    );
    expect(todos.length).toBeGreaterThan(5);
    const culpables = todos.filter((f) => importa(leer(f)).some((i) => /lib\/segmentos|components\/segmentos/.test(i)));
    expect(culpables).toEqual([]);
  });
});

describe("las pantallas solo leen", () => {
  it("ninguna página ni componente de pantalla importa el detector, la búsqueda ni la medición", () => {
    const pantallas = [...ficheros("app/(app)/rutas/segmentos"), ...ficheros("components/segmentos")].filter((f) => !esTest(f) && !f.endsWith("actions.ts"));
    expect(pantallas.length).toBeGreaterThan(5);
    const MIDEN = [/lib\/segmentos\/detectar$/, /lib\/segmentos\/historico$/, /lib\/segmentos\/al-llegar$/, /lib\/segmentos\/segmentos-escritura$/];
    const culpables = pantallas.flatMap((f) => importa(leer(f)).filter((i) => MIDEN.some((p) => p.test(i))).map((i) => `${f} → ${i}`));
    expect(culpables).toEqual([]);
  });

  it("la lectura no escribe: `segmentos-queries.ts` no tiene ni un insert, update, delete, upsert ni rpc", () => {
    const texto = leer("lib/segmentos/segmentos-queries.ts");
    expect(texto).not.toMatch(/\.(insert|update|delete|upsert|rpc)\(/);
  });
});

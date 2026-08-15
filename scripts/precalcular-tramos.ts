/**
 * precalcular-tramos.ts — Genera el fichero de tramos de una zona.
 *
 * El trabajo caro (traerse la red viaria y medirle la altura a cada tramo) se
 * hace AQUÍ, una vez, sin prisa y con reintentos. La app solo lee el resultado.
 * El porqué está en `lib/rutas/osm/zonas.ts`.
 *
 * USO:
 *   npx tsx scripts/precalcular-tramos.ts madrid-centro 40.4169 -3.7035 3000
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { contraerTramos } from "../lib/rutas/osm/grafo";
import { parsearRedViaria, construirConsultaTramos } from "../lib/rutas/osm/consulta";
import { perfilesDeAlturas } from "../lib/rutas/osm/elevacion";
import {
  desnivelAcumuladoM,
  desnivelPorKm,
  largoDeTramo,
  muestrear,
  pendienteNetaPct,
  sinuosidad,
} from "../lib/rutas/osm/metricas";
import type { TramoGuardado, ZonaTramos } from "../lib/rutas/osm/zonas";

/**
 * Espejos de Overpass, en orden. Ninguno es fiable por sí solo —los tres
 * dieron 504 en algún momento de las pruebas del 2026-08-14—, pero entre los
 * tres y con reintentos siempre acaba saliendo. Offline eso no cuesta nada.
 */
const ESPEJOS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const AGENTE = "entrenos-atleta/0.1 (precalculo de tramos; contacto vía github)";

/** Solo se guardan tramos que puedan servir para algo. */
const LARGO_MINIMO_M = 500;
const SINUOSIDAD_MAXIMA = 1.25;
/** Un punto cada 50 m basta para dibujar el tramo en un móvil. */
const PASO_DIBUJO_M = 50;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function traerRed(consulta: string): Promise<unknown> {
  for (let vuelta = 1; vuelta <= 3; vuelta++) {
    for (const espejo of ESPEJOS) {
      const t0 = Date.now();
      try {
        const r = await fetch(`${espejo}?data=${encodeURIComponent(consulta)}`, {
          headers: { "User-Agent": AGENTE },
          signal: AbortSignal.timeout(180_000),
        });
        if (!r.ok) {
          console.log(`  ${new URL(espejo).host}: HTTP ${r.status} (${Date.now() - t0} ms)`);
          await esperar(3000);
          continue;
        }
        const datos = await r.json();
        console.log(`  ${new URL(espejo).host}: OK en ${Math.round((Date.now() - t0) / 1000)} s`);
        return datos;
      } catch (e) {
        console.log(`  ${new URL(espejo).host}: ${e instanceof Error ? e.name : "fallo"}`);
        await esperar(3000);
      }
    }
    console.log(`  vuelta ${vuelta} sin suerte; esperando antes de reintentar…`);
    await esperar(15_000);
  }
  throw new Error("Ningún espejo de Overpass respondió tras 3 vueltas.");
}

/** Deja un punto cada ~50 m: el trazado completo engorda el fichero sin aportar. */
function adelgazar(coords: Array<{ lat: number; lon: number }>): Array<[number, number]> {
  return muestrear(coords, PASO_DIBUJO_M).map((p) => [
    Number(p.lat.toFixed(6)),
    Number(p.lon.toFixed(6)),
  ]);
}

async function main() {
  const [clave, latRaw, lonRaw, radioRaw] = process.argv.slice(2);
  if (!clave || !latRaw || !lonRaw) {
    throw new Error("Uso: precalcular-tramos.ts <clave> <lat> <lon> [radioM]");
  }

  const centro = { lat: Number(latRaw), lon: Number(lonRaw) };
  const radioM = Number(radioRaw ?? 3000);

  console.log(`\nZona «${clave}» · ${centro.lat},${centro.lon} · radio ${radioM} m\n`);
  console.log("Trayendo la red viaria…");

  const red = parsearRedViaria(
    (await traerRed(construirConsultaTramos(centro, radioM))) as { elements?: [] },
  );
  console.log(`  ${red.ways.length} ways · ${red.nodos.size} nodos · ${red.obstaculos.size} obstáculos`);

  const cosidos = contraerTramos(red.ways, red.nodos, red.obstaculos);
  console.log(`\nCosidos: ${cosidos.length} tramos`);

  const candidatos = cosidos
    .map((tramo) => ({ tramo, largoM: largoDeTramo(tramo.coords), sinu: sinuosidad(tramo.coords) }))
    .filter((c) => c.largoM >= LARGO_MINIMO_M && c.sinu <= SINUOSIDAD_MAXIMA)
    .sort((a, b) => b.largoM - a.largoM);

  console.log(`Candidatos (≥${LARGO_MINIMO_M} m y rectos): ${candidatos.length}`);
  if (candidatos.length === 0) throw new Error("Ningún tramo aprovechable en esta zona.");

  console.log("\nMidiendo alturas en el CNIG (de seis en seis)…");
  const t0 = Date.now();
  const perfiles = await perfilesDeAlturas(candidatos.map((c) => muestrear(c.tramo.coords)));
  console.log(`  ${Math.round((Date.now() - t0) / 1000)} s`);

  const tramos: TramoGuardado[] = [];
  let sinAltura = 0;

  candidatos.forEach(({ tramo, largoM, sinu }, i) => {
    const perfil = perfiles[i];
    // Sin altura no se guarda: un tramo sin desnivel medido no se puede juzgar,
    // y guardarlo como si fuera llano sería inventar.
    if (!perfil) {
      sinAltura++;
      return;
    }

    tramos.push({
      id: tramo.id,
      nombre: tramo.nombre,
      largoM,
      desnivelPorKm: desnivelPorKm(desnivelAcumuladoM(perfil), largoM),
      pendienteMediaPct: pendienteNetaPct(perfil, largoM),
      sinuosidad: Math.round(sinu * 100) / 100,
      superficie: tramo.tags.surface ?? null,
      coords: adelgazar(tramo.coords),
    });
  });

  const zona: ZonaTramos = {
    clave,
    centro,
    radioM,
    calculadoEn: new Date().toISOString(),
    tramos,
  };

  const destino = resolve(process.cwd(), "lib/rutas/osm/__zonas__", `${clave}.json`);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, JSON.stringify(zona) + "\n", "utf8");

  const llanos = tramos.filter((t) => t.desnivelPorKm <= 15).length;
  console.log(`\nGuardados ${tramos.length} tramos (${llanos} llanos), ${sinAltura} sin altura.`);
  console.log(`→ ${destino}`);
  console.log(`\nAcuérdate de importarlo en lib/rutas/osm/zonas.ts.`);
}

main().catch((e) => {
  console.error(`\n${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

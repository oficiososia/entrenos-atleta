/**
 * precalcular-tramos.ts — Calcula los tramos de la ZONA que cubre un punto, con
 * el mismo cálculo que la app (`lib/rutas/osm/calcular-zona.ts`), y deja el
 * resultado en un JSON para mirarlo.
 *
 * La app ya calcula sola cada zona la primera vez que alguien la pide (ver
 * `lib/rutas/osm/zonas-queries.ts`); esto sirve para ver qué saldría en una
 * zona sin esperar a que nadie la pida, o para medir el tiempo de Overpass.
 * No escribe en la base: no hay clave de servicio (ver `lib/supabase/server.ts`).
 *
 * USO:
 *   npx tsx scripts/precalcular-tramos.ts 40.4169 -3.7035 [salida.json]
 */
import { writeFileSync } from "node:fs";

import { calcularTramosDeZona } from "../lib/rutas/osm/calcular-zona";
import { celdaDe, hayAlturaEn, RADIO_ZONA_M } from "../lib/rutas/osm/celdas";

async function main() {
  const [latRaw, lonRaw, salida] = process.argv.slice(2);
  if (!latRaw || !lonRaw) throw new Error("Uso: precalcular-tramos.ts <lat> <lon> [salida.json]");

  const punto = { lat: Number(latRaw), lon: Number(lonRaw) };
  const { clave, centro } = celdaDe(punto);
  console.log(`\nZona ${clave} · centro ${centro.lat},${centro.lon} · radio ${RADIO_ZONA_M} m`);
  if (!hayAlturaEn(punto)) console.log("  (fuera de las cajas del MDT05: la app diría «sin cobertura»)");

  const t0 = Date.now();
  const r = await calcularTramosDeZona(centro, RADIO_ZONA_M);
  const s = Math.round((Date.now() - t0) / 1000);

  if (r.estado === "fallida") {
    console.log(`\nFallida en ${s} s: ${r.motivo}`);
    process.exit(1);
  }
  const llanos = r.tramos.filter((t) => t.desnivelPorKm <= 15).length;
  console.log(`\n${r.tramos.length} tramos (${llanos} llanos) en ${s} s.`);
  if (salida) {
    writeFileSync(salida, JSON.stringify({ clave, centro, radioM: RADIO_ZONA_M, tramos: r.tramos }) + "\n", "utf8");
    console.log(`→ ${salida}`);
  }
}

main().catch((e) => {
  console.error(`\n${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

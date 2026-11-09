/**
 * Lee los JSON que deja probar.mjs y escribe tablas Markdown (matriz
 * dispositivo × pantalla y detalle por sección) para el informe de QA.
 * Uso: node scripts/dispositivos/resumen.mjs <dir con los .json>
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2]);
const orden = ["iphone-se", "iphone-13", "iphone-15-pro-max", "iphone-15-pro-horizontal", "galaxy-s9", "galaxy-s24", "pixel-7", "ipad-mini", "ipad-pro-11", "320x568-chromium", "320x568-webkit", "iphone-13-en-chromium"];
const R = orden.filter((o) => fs.existsSync(path.join(dir, o + ".json"))).map((o) => JSON.parse(fs.readFileSync(path.join(dir, o + ".json"), "utf8")));
const pantallas = [...new Set(R.flatMap((r) => [...r.filas, ...r.sinSesion].map((f) => f.pantalla)))];

const celda = (f, conSesion) => {
  if (!f) return "n/d";
  if (conSesion && (f.urlFinal ?? "").startsWith("/login")) return "FALLO sesión";
  if (f.error) return "FALLO";
  const s = f.sonda ?? {};
  const graves = [];
  if (f.status >= 400) graves.push("http");
  if (f.pageerrors.length) graves.push("pageerror");
  if (s.hOverflow) graves.push("scrollX");
  if (graves.length) return "FALLO " + graves.join("+");
  const av = [];
  if ((s.inputsPequenos ?? []).length) av.push("fuente<16");
  if (s.tactilesPequenos) av.push(`tap<44:${s.tactilesPequenos}`);
  return av.length ? "OK*" : "OK";
};

let md = "";
md += "| Pantalla | " + R.map((r) => r.dispositivo).join(" | ") + " |\n|---|" + R.map(() => "---").join("|") + "|\n";
for (const p of pantallas) {
  md += `| ${p} | ` + R.map((r) => { const a = r.filas.find((f) => f.pantalla === p); return a ? celda(a, true) : celda(r.sinSesion.find((f) => f.pantalla === p), false); }).join(" | ") + " |\n";
}
md += "\n";

// Tactiles y campos por dispositivo (totales)
md += "\n### Totales por dispositivo\n\n| Dispositivo | Motor | Viewport | Pantallas con scroll-X | Páginas con pageerror | Objetivos <44 (suma) | Objetivos <32 (suma) | Campos <16px (suma) | Tiempo |\n|---|---|---|---|---|---|---|---|---|\n";
for (const r of R) {
  const fs_ = [...r.filas, ...r.sinSesion];
  const ox = fs_.filter((f) => f.sonda?.hOverflow).map((f) => f.pantalla);
  const pe = fs_.filter((f) => f.pageerrors.length).length;
  const t = fs_.reduce((a, f) => a + (f.sonda?.tactilesPequenos ?? 0), 0);
  const t32 = fs_.reduce((a, f) => a + (f.sonda?.tactiles32 ?? 0), 0);
  const ip = fs_.reduce((a, f) => a + (f.sonda?.inputsPequenos?.length ?? 0), 0);
  md += `| ${r.dispositivo} | ${r.motor} | ${r.viewport.width}x${r.viewport.height} | ${ox.join(", ") || "-"} | ${pe} | ${t} | ${t32} | ${ip} | ${r.segundos}s |\n`;
}

// Detalle: scroll-X, offenders, pageerrors, consola, http
md += "\n### Detalle de incidencias\n\n";
for (const r of R) {
  const lines = [];
  for (const f of [...r.filas, ...r.sinSesion]) {
    if (f.error) lines.push(`- ${f.pantalla}: ERROR ${f.error}`);
    if (f.sonda?.hOverflow) lines.push(`- ${f.pantalla}: scroll horizontal (scrollW ${f.sonda.scrollW} > ${f.sonda.vw}); ${f.sonda.offenders.join("; ")}`);
    if (f.pageerrors.length) lines.push(`- ${f.pantalla}: pageerror ${[...new Set(f.pageerrors)].join(" | ").slice(0, 200)}`);
    if (f.http.length) lines.push(`- ${f.pantalla}: HTTP ${f.http.join(" | ").slice(0, 200)}`);
    if (f.sonda?.inputsPequenos?.length) lines.push(`- ${f.pantalla}: campos <16px ${f.sonda.inputsPequenos.join("; ")}`);
    if (f.urlFinal && f.urlFinal !== f.url) lines.push(`- ${f.pantalla}: redirige a ${f.urlFinal}`);
  }
  md += `**${r.dispositivo}**\n${lines.length ? lines.join("\n") : "- sin incidencias"}\n\n`;
}
fs.writeFileSync(path.join(dir, "resumen.md"), md);
console.log(md.length, "bytes ->", path.join(dir, "resumen.md"));

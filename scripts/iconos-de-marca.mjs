/**
 * iconos-de-marca.mjs — los ICONOS de la app instalada para un kit de marca
 * (19-dic-2026), a partir de su símbolo en PNG y su color de fondo.
 *
 * USO:
 *   node scripts/iconos-de-marca.mjs <id> <simbolo.png> <fondo>
 *   node scripts/iconos-de-marca.mjs tritones-rioja public/marcas/tritones-rioja/salamandra.png "#0f2e2c"
 *
 * Escribe en `public/marcas/<id>/` los ficheros que pide `KitDeMarca.iconos`:
 * icon.svg e icon-maskable.svg (con el PNG dentro, en base64: un SVG usado
 * como icono no carga imágenes externas), icon-192/512/180.png,
 * icon-maskable-512.png y badge-96.png (silueta blanca: Android solo usa el
 * alfa). Rasteriza con el Chromium de Playwright, que ya es del proyecto.
 *
 * Nexo NO pasa por aquí: sus iconos son dibujo vectorial propio (public/icon.svg).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const [id, simbolo, fondo] = process.argv.slice(2);
if (!id || !simbolo || !/^#[0-9a-f]{6}$/i.test(fondo ?? "")) {
  console.error('Uso: node scripts/iconos-de-marca.mjs <id> <simbolo.png> "#rrggbb"');
  process.exit(1);
}

const destino = join(process.cwd(), "public", "marcas", id);
mkdirSync(destino, { recursive: true });
const png = `data:image/png;base64,${readFileSync(simbolo).toString("base64")}`;

/** El icono en SVG: fondo redondeado (o a sangre, si es maskable) y el símbolo centrado. */
function svg({ maskable }) {
  // Zona segura del maskable: el 80 % central; el símbolo ocupa la mitad.
  const lado = maskable ? 256 : 320;
  const pos = (512 - lado) / 2;
  const rx = maskable ? 0 : 115.2; // 22,5 % del lado, el radio del icono de Nexo
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512">
  <!-- Generado por scripts/iconos-de-marca.mjs (${id}). No editar a mano. -->
  <rect width="512" height="512" rx="${rx}" fill="${fondo}"/>
  <image href="${png}" xlink:href="${png}" x="${pos}" y="${pos}" width="${lado}" height="${lado}" preserveAspectRatio="xMidYMid meet"/>
</svg>
`;
}

const icono = svg({ maskable: false });
const maskable = svg({ maskable: true });
writeFileSync(join(destino, "icon.svg"), icono);
writeFileSync(join(destino, "icon-maskable.svg"), maskable);

const navegador = await chromium.launch();
const pagina = await navegador.newPage();

async function rasterizar(html, lado, fichero) {
  await pagina.setViewportSize({ width: lado, height: lado });
  await pagina.setContent(
    `<html><body style="margin:0;background:transparent">${html.replace("<svg ", `<svg width="${lado}" height="${lado}" `)}</body></html>`,
  );
  await pagina.screenshot({ path: join(destino, fichero), omitBackground: true, clip: { x: 0, y: 0, width: lado, height: lado } });
  console.log(`  ${fichero}`);
}

console.log(`Iconos de ${id} en public/marcas/${id}/:`);
await rasterizar(icono, 192, "icon-192.png");
await rasterizar(icono, 512, "icon-512.png");
// iOS redondea él solo: el de la pantalla de inicio va a sangre, sin esquinas.
await rasterizar(maskable, 180, "icon-180.png");
await rasterizar(maskable, 512, "icon-maskable-512.png");
// El badge: el símbolo en blanco puro sobre transparente.
await rasterizar(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><image href="${png}" x="8" y="8" width="80" height="80" preserveAspectRatio="xMidYMid meet" style="filter:brightness(0) invert(1)"/></svg>`,
  96,
  "badge-96.png",
);
await navegador.close();

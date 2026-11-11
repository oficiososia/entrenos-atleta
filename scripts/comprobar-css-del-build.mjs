/**
 * comprobar-css-del-build.mjs — guardián de `npm run build` (11-nov-2026).
 *
 * Tras `next build`, comprueba que el CSS emitido en `.next/static` lleva todas
 * las variables y clases que declara `app/globals.css`. Si falta alguna, el
 * build se compiló con un `globals.css` viejo (ver la cabecera de
 * `lib/design/css-del-build.mjs`) y sale con código 1: mejor un despliegue
 * fallido que una app en producción con esquinas en pico y textos tapados.
 *
 * USO: lo lanza `npm run build`; a mano, `node scripts/comprobar-css-del-build.mjs`
 * después de un `next build`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { declaradoEnGlobals, faltanEnElBuild } from "../lib/design/css-del-build.mjs";

const raiz = process.cwd();

function cssDe(dir) {
  let todo = "";
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) todo += cssDe(ruta);
    else if (nombre.endsWith(".css")) todo += readFileSync(ruta, "utf8");
  }
  return todo;
}

const declarado = declaradoEnGlobals(readFileSync(join(raiz, "app", "globals.css"), "utf8"));
const emitido = cssDe(join(raiz, ".next", "static"));
const faltan = faltanEnElBuild(declarado, emitido);

if (faltan.length > 0) {
  console.error(
    `\n✗ El CSS del build no lleva ${faltan.length} cosa(s) de app/globals.css:\n  ${faltan.join(" ")}\n` +
      "  El build compiló un globals.css viejo. Vuelve a construir sin caché (en Vercel: Redeploy sin «Use existing Build Cache»).\n",
  );
  process.exit(1);
}
console.log(
  `✓ CSS del build: las ${declarado.variables.length} variables y ${declarado.clases.length} clases de app/globals.css están dentro.`,
);

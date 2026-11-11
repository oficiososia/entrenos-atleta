/**
 * ¿Lleva el CSS compilado TODO lo que declara `app/globals.css`?
 *
 * Por qué existe (11-nov-2026): el despliegue de 1623ef5 salió con el
 * `globals.css` de un commit anterior compilado dentro (la caché persistente
 * de Turbopack que Vercel restaura entre builds), mientras los CSS Modules y
 * las utilidades de Tailwind sí eran los nuevos. En producción faltaban
 * `--radio-*`, `--control-*`, `.concentrica` y `.diana`: la tira de días en
 * pico, el segmentado elegido tapado por su pastilla y los avisos cuadrados.
 * En local, con un build limpio, todo estaba bien, así que nada lo vio.
 *
 * Funciones puras (texto entra, lista sale). Las usa el guardián de build
 * `scripts/comprobar-css-del-build.mjs`, que corre detrás de `next build` en
 * `npm run build` y tumba el build si falta algo. JS plano y no TS: el
 * guardián lo ejecuta `node` a pelo en Vercel, sin quitar tipos.
 */

/** Quita los comentarios `/* … *\/` (no hay comentarios de línea en CSS). */
function sinComentarios(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Quita los bloques `@theme …{…}` con sus llaves anidadas: sus variables son
 * de Tailwind, que solo emite las que se usan, y no son contrato de la app.
 */
function sinBloquesTheme(css) {
  let salida = "";
  let i = 0;
  while (i < css.length) {
    const j = css.indexOf("@theme", i);
    if (j < 0) {
      salida += css.slice(i);
      break;
    }
    salida += css.slice(i, j);
    const abre = css.indexOf("{", j);
    if (abre < 0) break;
    let nivel = 1;
    let k = abre + 1;
    while (k < css.length && nivel > 0) {
      if (css[k] === "{") nivel++;
      else if (css[k] === "}") nivel--;
      k++;
    }
    i = k;
  }
  return salida;
}

/**
 * Las variables (`--x:`) y las clases (`.x` en un selector) que declara un
 * `globals.css`, sin las de `@theme`.
 * @param {string} css
 * @returns {{ variables: string[]; clases: string[] }}
 */
export function declaradoEnGlobals(css) {
  const limpio = sinBloquesTheme(sinComentarios(css));
  const variables = new Set();
  for (const m of limpio.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)) variables.add(m[1]);
  const clases = new Set();
  // Un selector es el texto entre el final del bloque anterior (`;`, `{`, `}`)
  // y la llave que abre el suyo. De ahí, las `.clase` (no `0.5` ni urls).
  for (const m of limpio.matchAll(/(?<=^|[;{}])([^;{}]+)\{/g)) {
    const selector = m[1].trim();
    if (selector.startsWith("@")) continue;
    for (const c of selector.matchAll(/(?<![\w-])\.([a-zA-Z_][\w-]*)/g)) clases.add(c[1]);
  }
  return { variables: [...variables].sort(), clases: [...clases].sort() };
}

/**
 * Lo declarado que NO aparece en el CSS compilado.
 * @param {{ variables: string[]; clases: string[] }} declarado
 * @param {string} cssDelBuild todo el CSS emitido, concatenado
 * @returns {string[]} `--x` o `.x` que faltan; vacío si está todo
 */
export function faltanEnElBuild(declarado, cssDelBuild) {
  const faltan = [];
  for (const v of declarado.variables) {
    if (!cssDelBuild.includes(`${v}:`)) faltan.push(v);
  }
  for (const c of declarado.clases) {
    const re = new RegExp(`\\.${c.replace(/[-]/g, "\\-")}(?![\\w-])`);
    if (!re.test(cssDelBuild)) faltan.push(`.${c}`);
  }
  return faltan;
}

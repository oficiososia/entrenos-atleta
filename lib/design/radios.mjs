/**
 * La escala de radios hecha comprobable (guía: `docs/marca/GUIA-ESTILO-UI.md` §1).
 *
 * Un botón, campo o chip lleva un radio DE LA ESCALA: `--radio-pildora`,
 * `--radio-control`, `--radio-pequeno`, `--radio-hoja`, `--radio-tarjeta` o el
 * `--radio-interior` de su caja `.concentrica` (y sus alias `--radius-sheet`,
 * `--radius-tarjeta`). Fuera: los `rounded-none/sm/md/lg/xl/2xl/3xl` de
 * Tailwind, los `rounded-[12px]` y los `border-radius: 12px` sueltos. Se
 * toleran `999px`/`9999px`/`rounded-full` (= píldora), `50%` (un círculo) y `0`
 * en una esquina que apoya en otra cosa (`0 0 var(--…) var(--…)`).
 *
 * Funciones puras sobre el TEXTO de un fichero. Las usa
 * `lib/design/radios.test.ts`, que barre `app/` y `components/`.
 */

/** Clases de Tailwind de radio que no son de la escala. */
export const ROUNDED_FUERA = /(?<![\w-])rounded(?:-(?:[tblrse]|tl|tr|bl|br|ss|se|es|ee))?-(?:none|sm|md|lg|xl|2xl|3xl|\[\d[\d.]*(?:px|rem|em)\])(?![\w-])/g;

/** Apertura de una etiqueta JSX que es un control. */
const CONTROL_JSX = /<(?:button|Button|input|Input|select|Select|textarea|Textarea|Link|a)(?=[\s/>])/g;

/**
 * El texto de la etiqueta de apertura que empieza en `desde`, hasta su `>`
 * de cierre: las llaves `{…}` (un `onClick={() => …}`, un `cn(...)`) y las
 * comillas no la cortan.
 */
function etiquetaDesde(fuente, desde) {
  let llaves = 0;
  let comilla = null;
  for (let i = desde + 1; i < fuente.length; i++) {
    const c = fuente[i];
    if (comilla) {
      if (c === comilla && fuente[i - 1] !== "\\") comilla = null;
    } else if (c === '"' || c === "'" || c === "`") comilla = c;
    else if (c === "{") llaves++;
    else if (c === "}") llaves--;
    else if (c === ">" && llaves === 0) return fuente.slice(desde, i + 1);
  }
  return fuente.slice(desde);
}

/**
 * Las clases fuera de escala en los controles JSX de un `.tsx` (en su
 * `className`, aunque vaya en varias líneas o con `cn(...)`).
 * @param {string} fuente
 * @returns {string[]} `línea: clase`
 */
export function radiosFueraEnControlesJsx(fuente) {
  const fuera = [];
  for (const m of fuente.matchAll(CONTROL_JSX)) {
    const etiqueta = etiquetaDesde(fuente, m.index ?? 0);
    for (const r of etiqueta.matchAll(ROUNDED_FUERA)) {
      const linea = fuente.slice(0, (m.index ?? 0) + (r.index ?? 0)).split("\n").length;
      fuera.push(`${linea}: ${r[0]}`);
    }
  }
  return fuera;
}

/** ¿Es de la escala un valor de `border-radius`? */
export function valorDeRadioEnEscala(valor) {
  const v = valor.replace(/!important/, "").trim();
  if (v === "inherit" || v === "0") return true;
  // Cada esquina por separado: una vale si es token, píldora, círculo o 0.
  // Partido por los espacios de primer nivel (los de dentro de `calc(…)` no cuentan).
  const partes = [];
  let actual = "";
  let nivel = 0;
  for (const c of v) {
    if (c === "(") nivel++;
    else if (c === ")") nivel--;
    if (/\s/.test(c) && nivel === 0) {
      if (actual) partes.push(actual);
      actual = "";
    } else actual += c;
  }
  if (actual) partes.push(actual);
  return partes.every(
    (p) =>
      p === "0" ||
      p === "/" ||
      p === "50%" ||
      /^9{3,}px$/.test(p) ||
      /^(var|calc|max)\(.*--(radio|radius-sheet|radius-tarjeta)/.test(p),
  );
}

/** Selectores de módulo que nombran un control. */
export const SELECTOR_DE_CONTROL = /(boton|btn|button|chip|campo|input|select|pildora|opcion|activar|cerrar|accion|tab(?!la))/i;

/**
 * Los `border-radius` fuera de escala de las reglas de un CSS Module cuyo
 * selector nombra un control (`.boton`, `.chip`, `.campo`, `.opcion`…).
 * @param {string} css
 * @returns {string[]} `línea: selector → valor`
 */
export function radiosFueraEnControlesCss(css) {
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const fuera = [];
  for (const m of sinComentarios.matchAll(/(?<=^|[;{}])([^;{}@]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    if (!SELECTOR_DE_CONTROL.test(selector)) continue;
    for (const d of m[2].matchAll(/border(?:-[a-z]+)*-radius\s*:\s*([^;]+)/g)) {
      if (valorDeRadioEnEscala(d[1])) continue;
      const linea = sinComentarios.slice(0, (m.index ?? 0) + m[1].length + 1 + (d.index ?? 0)).split("\n").length;
      fuera.push(`${linea}: ${selector.replace(/\s+/g, " ")} → ${d[1].trim()}`);
    }
  }
  return fuera;
}

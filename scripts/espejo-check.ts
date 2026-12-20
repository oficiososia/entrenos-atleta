/**
 * espejo-check.ts — ¿Siguen iguales las copias que este repo tiene de entrenos-online?
 *
 * Los dos repos son independientes y se despliegan por separado (no hay paquete
 * compartido a propósito), así que el código copiado de uno a otro deriva en
 * silencio: un arreglo en un lado no llega solo al otro. El caso que lo motivó:
 * el CTL del atleta salió a la mitad durante un mes porque el arreglo del
 * entrenador (`f3033aa`) nunca cruzó.
 *
 * Qué compara:
 *   1. Los ficheros marcados en su primera línea con
 *        // ESPEJO de entrenos-online/<ruta> — idéntico. …
 *      contra su original. Normaliza el formato antes de comparar: compara la
 *      secuencia de TOKENS (sin comentarios ni espacios, sin `;`, sin coma
 *      final, comillas simples = dobles) y traduce las rutas de import que
 *      cambian de nombre entre repos (`ALIAS_IMPORT`). Si un «idéntico»
 *      difiere, sale con código 1.
 *      Los marcados «adaptado: …» solo se listan: su diferencia es a propósito.
 *   1b. Al revés: las COPIAS que el entrenador tiene de ficheros que nacen
 *      AQUÍ (`COPIAS_EN_EL_ENTRENADOR`; allí llevan en su primera línea
 *      `// ESPEJO de entrenos-atleta/<ruta> — idéntico`), con la misma
 *      normalización (un CSS: sin comentarios y con los espacios juntos). Si
 *      una difiere o falta, también sale con código 1. Hoy la lista está
 *      vacía: desde el pintor único (6-dic) el informe personal y sus piezas
 *      nacen allí y se copian aquí por 1 y 1d.
 *   1c. Los DATOS copiados de allí (`DATOS_COPIADOS`, un JSON): iguales una
 *      vez leídos; si no, también sale con código 1.
 *   1d. Los CSS copiados de allí (`CSS_COPIADOS`, sin cabecera posible): sin
 *      comentarios y con los espacios juntos, iguales; si faltan aquí o allí
 *      o difieren, también sale con código 1.
 *   2. Las funciones exportadas con el MISMO NOMBRE en `lib/` de los dos repos,
 *      con la misma normalización. Lista las que difieren, separando las que
 *      viven en ficheros ESPEJO (copias) de las homónimas (mismo nombre, otra
 *      cosa). Es informativo: no cambia el código de salida.
 *
 * Si el repo hermano no está en ../entrenos-online (Vercel, un clon suelto),
 * avisa y sale con 0: en local es una comprobación de quien tiene los dos
 * repos, no una puerta. Con `ESPEJO_EXIGIR_HERMANO=1` (así lo corre
 * `.github/workflows/espejo.yml`) la falta del hermano es un ERROR y sale con
 * 2: en CI un checkout del hermano que falla en silencio daría verde sin
 * haber comparado nada.
 *
 * USO:
 *   npm run espejo:check
 *   npm run espejo:check -- --hermano C:/ruta/a/entrenos-online
 *   ESPEJO_EXIGIR_HERMANO=1 npm run espejo:check   # en CI
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Prefijos de import que se llaman distinto en este repo → como se llaman allí. */
const ALIAS_IMPORT: ReadonlyArray<readonly [string, string]> = [
  ["@/lib/intervals-icu/", "@/lib/intervals/"],
  ["@/lib/workouts/disciplina-del-libre", "@/lib/periodization/disciplina-del-libre"],
];

/** Carpetas donde buscar ficheros marcados y funciones exportadas. */
const CARPETAS = ["lib", "components", "app"];

const CABECERA = /^\/\/ ESPEJO de entrenos-online\/(\S+) — (idéntico|adaptado)/;

/**
 * Lo que nace aquí y el entrenador copia (la misma ruta en los dos repos). Hoy
 * vacía: el pintor del informe personal pasó a nacer en entrenos-online (el
 * pintor único, 6-dic) y Nexo lo copia en sentido normal (cabecera ESPEJO de
 * entrenos-online). Salieron de aquí el pintor viejo de Nexo (retirado de los dos
 * repos), `antes-de-usar.tsx` (se retira: el pintor trae su recuadro) y las piezas
 * que ahora nacen allí: `manana-del-dia-d.tsx` y `material-para-tachar.tsx` (sin
 * `.module.css`: sus clases están en `informe-carrera.css`), `idea-de-hidratos.tsx`,
 * `lib/legal/titular.ts` y `lib/preparacion-carrera/datos-clave-del-informe.ts`.
 * Se queda la comprobación por si vuelve a nacer algo aquí.
 */
const COPIAS_EN_EL_ENTRENADOR: string[] = [];

/**
 * DATOS copiados de entrenos-online (la misma ruta en los dos repos). Un JSON
 * no lleva cabecera: se compara entero, ya leído (el orden de las claves y el
 * formato no cuentan). Las fotos de la portada de la carrera: la página pública
 * pinta la misma que la guía (`fotos-de-la-guia.ts`, `fotosDeLaCarrera(clave).portada`).
 */
const DATOS_COPIADOS = [
  "lib/preparacion-carrera/fotos-de-la-guia.json",
  // Las raciones de USDA de la carga de hidratos (pc-reglas-1.4): las lee `reglas.ts`.
  "lib/preparacion-carrera/raciones-de-hidratos.json",
];

/**
 * CSS copiados de entrenos-online (la misma ruta en los dos repos). Un CSS no
 * puede llevar la cabecera en su primera línea (la comparación quita los
 * comentarios), así que va en esta lista y se compara normalizado
 * (`cssNormalizado`). El CSS del pintor del informe personal, acotado con
 * `@scope (.informe)` (el pintor único, 6-dic).
 */
const CSS_COPIADOS = ["components/preparacion-carrera/informe-carrera.css"];

/** Un JSON comparable: con las claves ordenadas. */
function jsonOrdenado(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(jsonOrdenado);
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, jsonOrdenado((v as Record<string, unknown>)[k])]));
  return v;
}

/** Un CSS comparable: sin comentarios, con los espacios juntos. */
const cssNormalizado = (ruta: string) =>
  readFileSync(ruta, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .trim();

function hermanoDeArgs(): string {
  const i = process.argv.indexOf("--hermano");
  if (i >= 0 && process.argv[i + 1]) return resolve(process.argv[i + 1]);
  return resolve(RAIZ, "..", "entrenos-online");
}

function listarTs(dir: string, conTests = false): string[] {
  if (!existsSync(dir)) return [];
  const fuera: string[] = [];
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre.startsWith(".")) continue;
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) fuera.push(...listarTs(ruta, conTests));
    else if (/\.(ts|tsx)$/.test(nombre) && (conTests || !/\.(test|spec)\.tsx?$/.test(nombre)) && !nombre.endsWith(".d.ts")) {
      fuera.push(ruta);
    }
  }
  return fuera;
}

const posix = (p: string) => p.split(sep).join("/");

function parsear(ruta: string): ts.SourceFile {
  const texto = readFileSync(ruta, "utf8");
  const kind = ruta.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(ruta, texto, ts.ScriptTarget.Latest, true, kind);
}

const esJsDoc = (k: ts.SyntaxKind) => k >= ts.SyntaxKind.FirstJSDocNode && k <= ts.SyntaxKind.LastJSDocNode;

/**
 * Secuencia de tokens normalizada de un nodo: sin comentarios (son trivia),
 * sin `;`, sin coma final antes de un cierre, cadenas por su VALOR (así ' y "
 * comparan igual) y con los prefijos de import traducidos si `traducir`.
 */
function tokens(nodo: ts.Node, sf: ts.SourceFile, traducir: boolean): string[] {
  const fuera: string[] = [];
  const visitar = (n: ts.Node) => {
    if (esJsDoc(n.kind)) return;
    const hijos = n.getChildren(sf);
    if (hijos.length > 0) {
      hijos.forEach(visitar);
      return;
    }
    if (n.kind === ts.SyntaxKind.SemicolonToken || n.kind === ts.SyntaxKind.EndOfFileToken) return;
    if (ts.isStringLiteral(n)) {
      let valor = n.text;
      if (traducir) for (const [de, a] of ALIAS_IMPORT) if (valor.startsWith(de)) valor = a + valor.slice(de.length);
      fuera.push(JSON.stringify(valor));
      return;
    }
    // CRLF y LF son el mismo salto: dentro de una plantilla `…` cuentan como texto.
    fuera.push(n.getText(sf).replace(/\r\n/g, "\n"));
  };
  visitar(nodo);
  // Coma final: `a, b,)` y `a, b)` son lo mismo.
  return fuera.filter((t, i) => !(t === "," && [")", "]", "}", ">"].includes(fuera[i + 1] ?? "")));
}

/** Primera diferencia entre dos secuencias, con un poco de contexto. */
function primeraDiferencia(a: string[], b: string[]): string {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ctx = (s: string[]) => s.slice(Math.max(0, i - 6), i + 10).join(" ");
  return `aquí:  …${ctx(a)}…\n      allí:  …${ctx(b)}…`;
}

type Funcion = { nombre: string; ruta: string; tokens: string[] };

/** Funciones exportadas de primer nivel: `export function` y `export const x = (…) =>`. */
function funcionesExportadas(ruta: string, relativa: string, traducir: boolean): Funcion[] {
  const sf = parsear(ruta);
  const fuera: Funcion[] = [];
  for (const st of sf.statements) {
    const exportada = ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exportada) continue;
    if (ts.isFunctionDeclaration(st) && st.name && st.body) {
      fuera.push({ nombre: st.name.text, ruta: relativa, tokens: tokens(st, sf, traducir) });
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) {
          fuera.push({ nombre: d.name.text, ruta: relativa, tokens: tokens(d, sf, traducir) });
        }
      }
    }
  }
  return fuera;
}

function main(): number {
  const hermano = hermanoDeArgs();
  if (!existsSync(join(hermano, "package.json"))) {
    if (process.env.ESPEJO_EXIGIR_HERMANO === "1") {
      console.error(`[espejo] No está el repo hermano en ${hermano} y ESPEJO_EXIGIR_HERMANO=1: sin él no se ha comparado nada.`);
      return 2;
    }
    console.warn(`[espejo] No está el repo hermano en ${hermano}: no hay nada con qué comparar. Se omite.`);
    return 0;
  }

  // 1. Ficheros marcados ESPEJO.
  const marcados: { ruta: string; original: string; modo: string }[] = [];
  for (const c of CARPETAS) {
    for (const ruta of listarTs(join(RAIZ, c), true)) {
      const primera = readFileSync(ruta, "utf8").split(/\r?\n/, 1)[0];
      const m = CABECERA.exec(primera);
      if (m) marcados.push({ ruta: posix(relative(RAIZ, ruta)), original: m[1], modo: m[2] });
    }
  }

  let rotos = 0;
  console.log(`\n== Ficheros ESPEJO (${marcados.length}) contra ${hermano}\n`);
  for (const f of marcados.sort((a, b) => a.ruta.localeCompare(b.ruta))) {
    const original = join(hermano, f.original);
    if (!existsSync(original)) {
      console.log(`  ✗ ${f.ruta}: su original ${f.original} ya no existe allí`);
      if (f.modo === "idéntico") rotos++;
      continue;
    }
    if (f.modo === "adaptado") {
      console.log(`  · ${f.ruta} (adaptado, no se compara entero)`);
      continue;
    }
    const sfA = parsear(join(RAIZ, f.ruta));
    const sfB = parsear(original);
    const a = tokens(sfA, sfA, true);
    const b = tokens(sfB, sfB, false);
    if (a.length === b.length && a.every((t, i) => t === b[i])) {
      console.log(`  ✓ ${f.ruta} = ${f.original}`);
    } else {
      rotos++;
      console.log(`  ✗ ${f.ruta} DIFIERE de ${f.original}\n      ${primeraDiferencia(a, b)}`);
    }
  }

  // 1b. Las copias que el entrenador tiene de lo que nace aquí.
  console.log(`\n== Copias en el entrenador (${COPIAS_EN_EL_ENTRENADOR.length}) de ficheros que nacen aquí\n`);
  for (const ruta of COPIAS_EN_EL_ENTRENADOR) {
    const copia = join(hermano, ruta);
    if (!existsSync(copia)) {
      rotos++;
      console.log(`  ✗ ${ruta}: falta la copia allí`);
      continue;
    }
    const cabecera = readFileSync(copia, "utf8").split(/\r?\n/, 1)[0] ?? "";
    if (!cabecera.includes(`ESPEJO de entrenos-atleta/${ruta} — idéntico`)) {
      rotos++;
      console.log(`  ✗ ${ruta}: la copia no lleva la cabecera ESPEJO`);
      continue;
    }
    let iguales: boolean;
    let detalle = "";
    if (ruta.endsWith(".css")) {
      iguales = cssNormalizado(join(RAIZ, ruta)) === cssNormalizado(copia);
    } else {
      const sfA = parsear(join(RAIZ, ruta));
      const sfB = parsear(copia);
      const a = tokens(sfA, sfA, false);
      const b = tokens(sfB, sfB, false);
      iguales = a.length === b.length && a.every((t, i) => t === b[i]);
      if (!iguales) detalle = `\n      ${primeraDiferencia(a, b)}`;
    }
    if (iguales) console.log(`  ✓ ${ruta} = la copia del entrenador`);
    else {
      rotos++;
      console.log(`  ✗ ${ruta} DIFIERE de su copia en el entrenador${detalle}`);
    }
  }

  // 1c. Los datos copiados de allí.
  console.log(`
== Datos copiados de entrenos-online (${DATOS_COPIADOS.length})
`);
  for (const ruta of DATOS_COPIADOS) {
    const original = join(hermano, ruta);
    if (!existsSync(original) || !existsSync(join(RAIZ, ruta))) {
      rotos++;
      console.log(`  ✗ ${ruta}: falta aquí o allí`);
      continue;
    }
    const leer = (r: string) => JSON.stringify(jsonOrdenado(JSON.parse(readFileSync(r, "utf8"))));
    if (leer(join(RAIZ, ruta)) === leer(original)) console.log(`  ✓ ${ruta} = ${ruta}`);
    else {
      rotos++;
      console.log(`  ✗ ${ruta} DIFIERE de su original: cópialo otra vez`);
    }
  }

  // 1d. Los CSS copiados de allí.
  console.log(`
== CSS copiados de entrenos-online (${CSS_COPIADOS.length})
`);
  for (const ruta of CSS_COPIADOS) {
    const original = join(hermano, ruta);
    const copia = join(RAIZ, ruta);
    if (!existsSync(original) || !existsSync(copia)) {
      rotos++;
      console.log(`  ✗ ${ruta}: falta ${existsSync(copia) ? "allí" : "aquí"}: cópialo de entrenos-online`);
      continue;
    }
    if (cssNormalizado(copia) === cssNormalizado(original)) console.log(`  ✓ ${ruta} = ${ruta}`);
    else {
      rotos++;
      console.log(`  ✗ ${ruta} DIFIERE de su original: cópialo otra vez`);
    }
  }

  // 2. Funciones exportadas con el mismo nombre.
  const espejoDe = new Map(marcados.map((f) => [f.ruta, f.original]));
  const aqui = listarTs(join(RAIZ, "lib")).flatMap((r) => funcionesExportadas(r, posix(relative(RAIZ, r)), true));
  const alli = new Map<string, Funcion[]>();
  for (const r of listarTs(join(hermano, "lib"))) {
    for (const fn of funcionesExportadas(r, posix(relative(hermano, r)), false)) {
      alli.set(fn.nombre, [...(alli.get(fn.nombre) ?? []), fn]);
    }
  }

  const iguales: string[] = [];
  const copiasDistintas: string[] = [];
  const homonimas: string[] = [];
  for (const fn of aqui) {
    const candidatas = alli.get(fn.nombre);
    if (!candidatas) continue;
    const igual = candidatas.find((c) => c.tokens.length === fn.tokens.length && c.tokens.every((t, i) => t === fn.tokens[i]));
    if (igual) {
      iguales.push(`${fn.nombre} (${fn.ruta})`);
      continue;
    }
    const pareja = candidatas.find((c) => c.ruta === espejoDe.get(fn.ruta)) ?? candidatas.find((c) => c.ruta === fn.ruta);
    if (pareja && espejoDe.has(fn.ruta)) {
      copiasDistintas.push(`  ≠ ${fn.nombre} — ${fn.ruta} vs ${pareja.ruta}\n      ${primeraDiferencia(fn.tokens, pareja.tokens)}`);
    } else {
      homonimas.push(`  ~ ${fn.nombre} — ${fn.ruta} vs ${candidatas.map((c) => c.ruta).join(", ")}`);
    }
  }

  console.log(`\n== Funciones exportadas con el mismo nombre: ${iguales.length + copiasDistintas.length + homonimas.length}`);
  console.log(`  ${iguales.length} idénticas`);
  console.log(`\n  En ficheros ESPEJO y distintas (${copiasDistintas.length}) — mirar si la diferencia es a propósito:`);
  console.log(copiasDistintas.length ? copiasDistintas.join("\n") : "  (ninguna)");
  console.log(`\n  Homónimas fuera de ESPEJO (${homonimas.length}) — mismo nombre, no son copias:`);
  console.log(homonimas.length ? homonimas.join("\n") : "  (ninguna)");

  console.log(
    rotos
      ? `\n[espejo] ${rotos} fichero(s) copiados han divergido o faltan. Un arreglo en un repo debe llevarse al otro.`
      : "\n[espejo] Los ficheros marcados «idéntico» siguen iguales.",
  );
  return rotos ? 1 : 0;
}

process.exit(main());

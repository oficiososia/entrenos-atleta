/**
 * LAS CAPAS DEL INFORME EN PANTALLA (decisión del dueño, 3-dic): arriba, lo que se
 * mira el día antes y el día D (las tres cifras grandes, «Tu día D», «Tus tomas» y la
 * gráfica del ritmo); todo lo demás, PLEGADO en una línea con un resumen sacado de sus
 * datos, que se abre con un toque o con el teclado. Las reglas puras:
 *   · `CAPAS`: qué se pliega. Una sección entera (su `h2` queda a la vista) o, dentro
 *     de una sección, lo que va DESPUÉS de su ancla (`desde`: el ritmo deja la gráfica
 *     arriba y pliega pasos y plan B; los hidratos dejan las tomas y pliegan la carga).
 *   · `resumenesDeLasCapas`: la línea de cada una, de los datos de la fila (nada de IA,
 *     nada de prosa explicativa: cifras, sitios y fechas).
 *   · `cssDeLasCapas`: la hoja que pliega ANTES de pintar (la pone `informe-web.tsx`
 *     con el resto de la vista web), sacada de la misma lista: un sitio.
 *
 * Lo pinta `components/preparacion-carrera/capas-del-informe.tsx` sobre el papel ya
 * pintado (`informe-impreso.tsx`, espejo del entrenador, no cambia). Solo pantalla y
 * solo con JavaScript (`data-capas`, que pone el guion de `informe-web.tsx`): sin
 * JavaScript se lee entero, como siempre; al imprimir, entero.
 */
import { fmtRango, referenciasDeLasReglas, seccionDespuesDeMeta } from "./informe";
import type { FotoDeLaCarrera, InformeDeCarrera } from "./modelo";
import type { PlanDelInforme } from "./plan";

export interface Capa {
  /** La sección del papel (`h2#sec-<seccion>`). */
  seccion: string;
  /** Si solo se pliega lo de DESPUÉS de esta pieza (hija directa de la sección). */
  desde?: string;
}

/** En el orden del papel (el canónico, `CLAVES_DE_SECCION`). Lo que no está aquí (resumen, nota, día D) no se pliega. */
export const CAPAS: readonly Capa[] = [
  { seccion: "prueba" },
  { seccion: "tiempo" },
  { seccion: "recorrido" },
  { seccion: "gestion", desde: '[data-bloque="plan-de-ritmo"]' },
  { seccion: "avituallamientos" },
  { seccion: "nutricion", desde: '[data-regla="TM"]' },
  { seccion: "dias_previos" },
  { seccion: "logistica" },
  { seccion: "material" },
  { seccion: "despues_de_meta" },
  { seccion: "entorno" },
];

/** La línea de una capa: `etiqueta` solo en las de dentro de una sección (las enteras ya tienen su título). */
export interface LineaDeLaCapa {
  etiqueta?: string;
  resumen: string;
}

export type ResumenesDeLasCapas = Partial<Record<string, LineaDeLaCapa>>;

/** La pieza de las referencias del pie («Fuentes»): se pliega como una capa más. */
export const CAPA_DE_LAS_FUENTES = "fuentes";
/** «Para comprar lo que te falta», dentro de «Tus tomas»: también se pliega. */
export const CAPA_DE_LA_COMPRA = "compra";

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** «2027-01-31» → «31 ene». */
export function fechaCorta(iso: string | null | undefined): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[3])} ${MES[Number(m[2]) - 1]}` : null;
}

/** «Avenida Santiago Montoto, Puerto de Sevilla (junto al Acuario)» → «Avenida Santiago Montoto». */
export function sitioCorto(lugar: string | null | undefined): string | null {
  const t = lugar?.split(/[,(]/)[0]?.trim();
  return t ? t : null;
}

const km = (x: number) => x.toLocaleString("es-ES", { maximumFractionDigits: 1 });

/** Cómo se cuentan los sitios de «Alrededores», en el orden en que se dicen. */
const SITIOS: ReadonlyArray<readonly [string, string, string]> = [
  ["hotel", "alojamiento", "alojamientos"],
  ["supermercado", "supermercado", "supermercados"],
  ["farmacia", "farmacia", "farmacias"],
  ["urgencias", "urgencias", "urgencias"],
  ["parque", "parque", "parques"],
  ["fuente", "fuente", "fuentes"],
  ["estacion", "parada", "paradas"],
  ["aparcamiento", "aparcamiento", "aparcamientos"],
  ["atraccion", "sitio que ver", "sitios que ver"],
];

/** «a», «a y b», «a, b y c». */
export function enumerar(partes: readonly string[]): string {
  if (partes.length <= 1) return partes[0] ?? "";
  return `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const unir = (partes: ReadonlyArray<string | null | undefined | false>) => partes.filter((p): p is string => !!p).join(" · ");

/**
 * La línea de cada capa con lo que hay en la fila. Una capa sin nada que decir no
 * lleva línea (se pliega igual, con su título y la flecha).
 * @param mapas cuántos mapas lleva «El recorrido» (los arma la página, no van en la fila).
 */
export function resumenesDeLasCapas(informe: InformeDeCarrera, mapas = 0): ResumenesDeLasCapas {
  const carrera = informe.entradas?.carrera as FotoDeLaCarrera | undefined;
  const plan = informe.cifras?.plan as PlanDelInforme | undefined;
  const c = informe.cifras;
  if (!carrera || !plan || !c) return {};
  const r: ResumenesDeLasCapas = {};
  const poner = (k: string, resumen: string, etiqueta?: string) => {
    if (resumen || etiqueta) r[k] = etiqueta ? { etiqueta, resumen } : { resumen };
  };

  // La carrera: la distancia y la primera frase de los cortes.
  const corte = carrera.cortes?.resumen?.split(/[;.]/)[0]?.trim();
  poner("prueba", unir([carrera.distancia_oficial, corte ? `cortes: ${corte}` : null]));

  if (mapas > 0) poner("recorrido", mapas === 1 ? "1 mapa" : `${mapas} mapas`);

  // Logística: la salida, dónde se recoge el dorsal y la consigna.
  const lg = carrera.logistica;
  const hora = plan.salida?.hora ?? carrera.hora_salida;
  const dorsal = sitioCorto(lg?.dorsal?.lugar);
  const consigna = sitioCorto(lg?.consigna?.lugar);
  poner("logistica", unir([hora ? `salida ${hora}` : null, dorsal ? `dorsal en ${dorsal}` : null, consigna ? `consigna en ${consigna}` : null]));

  // Avituallamientos: cuántos puestos y el primero.
  const puestos = plan.avituallamientos.tramos.flatMap((t) => t.puestos);
  if (puestos.length > 0) poner("avituallamientos", `${puestos.length} ${puestos.length === 1 ? "puesto" : "puestos"}, el primero en el km ${km(Math.min(...puestos.map((p) => p.km)))}`);

  // Lo que se pliega de los hidratos: la carga, la comida previa y la cafeína.
  const enNutricion = [
    plan.carga.aplica ? "carga de hidratos" : null,
    plan.comida_previa.tabla.length > 0 || plan.comida_previa.nombre ? (plan.comida_previa.nombre === "desayuno" || !plan.comida_previa.nombre ? "desayuno" : "comida previa") : null,
    plan.cafeina.aplica ? "cafeína" : null,
  ].filter((p): p is string => !!p);
  if (enNutricion.length > 0) poner("nutricion", plan.carga.aplica && plan.carga.gkg_dia ? `${fmtRango(plan.carga.gkg_dia, "g/kg")} al día` : "", conMayuscula(enumerar(enNutricion)));

  // Después de meta: su primera frase (la pantalla la corta a una línea).
  const despues = seccionDespuesDeMeta(plan)?.lineas[0];
  if (despues) poner("despues_de_meta", despues);

  // Días previos: cuándo empieza el afinamiento y la carga.
  const dia = (clave: string) => plan.calendario.find((d) => d.eventos.some((e) => e.clave === clave))?.fecha;
  const afinar = fechaCorta(dia("afinamiento_empieza"));
  const cargar = fechaCorta(dia("carga_empieza"));
  poner("dias_previos", unir([afinar ? `afinamiento desde el ${afinar}` : null, cargar ? `carga desde el ${cargar}` : null]));

  // Lo que se pliega del ritmo: los pasos, el plan B y la bici.
  const pasos = plan.pasos ?? [];
  const meta = pasos.find((p) => p.tipo === "meta")?.hora?.desde;
  const enRitmo = [pasos.length > 0 ? "tus pasos" : null, plan.plan_b && plan.plan_b.claves.length > 0 ? "plan B" : null, plan.bici.aplica ? "bici" : null].filter((p): p is string => !!p);
  if (enRitmo.length > 0) poner("gestion", meta ? `meta hacia las ${meta}` : "", conMayuscula(enumerar(enRitmo)));

  // Material: cuánto hay que llevar.
  const cosas = c.material?.grupos.reduce((n, g) => n + g.items.length, 0) ?? 0;
  poner("material", cosas > 0 ? `${cosas} cosas que llevar` : "");

  // El tiempo y la luz.
  const cl = c.clima;
  const luz = c.luz;
  const temperatura = cl && cl.aire_min_c !== null && cl.aire_max_c !== null ? `${km(cl.aire_min_c)}–${km(cl.aire_max_c)} °C` : null;
  poner("tiempo", unir([temperatura, cl?.viento_kmh != null ? `viento ${cl.viento_kmh} km/h` : null, luz?.amanecer ? `amanecer ${luz.amanecer}` : null, luz?.llegada_desde ? `llegada hacia las ${luz.llegada_desde}` : null]));

  // Alrededores: los sitios, contados por tipo (los tres primeros que haya).
  const lugares = informe.entradas?.entorno?.lugares ?? [];
  const cuentas = SITIOS.map(([tipo, uno, varios]) => {
    const n = lugares.filter((l) => l.tipo === tipo).length;
    return n === 0 ? null : `${n} ${n === 1 ? uno : varios}`;
  }).filter((p): p is string => !!p);
  if (cuentas.length > 0) poner("entorno", enumerar(cuentas.slice(0, 3)));

  // Para comprar (lo de «Tus tomas»): cuántos súper y el más cerca.
  const supers = lugares.filter((l) => l.tipo === "supermercado").sort((a, b) => a.distancia_m - b.distancia_m).slice(0, 3);
  if (supers.length > 0) poner(CAPA_DE_LA_COMPRA, `${supers.length} ${supers.length === 1 ? "supermercado" : "supermercados"}, el más cerca a ${supers[0]!.distancia_m} m`, "Para comprar lo que te falta");

  // Las fuentes del pie.
  const deLaCarrera = new Set(Object.values(carrera.fuentes ?? {})).size;
  const refs = referenciasDeLasReglas().length;
  poner(CAPA_DE_LAS_FUENTES, unir([`${refs} referencias científicas`, deLaCarrera > 0 ? `${deLaCarrera} de la carrera` : null]), "Fuentes");

  return r;
}

/** El selector de la sección `seccion` del papel. */
export const selectorDeLaSeccion = (seccion: string) => `section[aria-labelledby="sec-${seccion}"]`;

/**
 * La hoja que pliega cada capa ANTES de pintar (solo pantalla y solo con `data-capas`
 * en `raiz`): de una sección entera queda su título y su fila; de una parcial, lo de
 * hasta su ancla. `data-capa-abierta` (en la sección) la abre. También la FORMA de la
 * sección plegada (una línea: el título y, al lado o debajo en el móvil, su fila, que
 * mide `--capa-alto` con la fila dentro): así, al meter la fila después, nada salta.
 * (4-dic, el lenguaje de la guía) Plegada, la sección es una TARJETA blanca con su número en la
 * píldora y su título en 900 (el número lo pone `informe-impreso.module.css`); las plegadas
 * seguidas van juntas, a 10 px; abierta, vuelve a ser un capítulo.
 */
export function cssDeLasCapas(raiz: string): string {
  const reglas = CAPAS.map(({ seccion, desde }) => {
    const sec = `${raiz} ${selectorDeLaSeccion(seccion)}:not([data-capa-abierta])`;
    return desde ? `${sec} > ${desde} ~ :not([data-capa-fila])` : `${sec} > :not(h2):not([data-capa-fila])`;
  });
  const enteras = CAPAS.filter((c) => !c.desde).map((c) => `${raiz} ${selectorDeLaSeccion(c.seccion)}`);
  const todas = (sufijo: string) => enteras.map((e) => `${e}${sufijo}`).join(",");
  const plegada = `:is(${enteras.join(",")}):not([data-capa-abierta])`;
  // `!important`: algunos bloques del papel llevan su `display` en línea (la logística, espejo del A4).
  return [
    `@media screen{`,
    `${reglas.join(",")}{display:none!important}`,
    `${todas("")}{display:grid;grid-template-columns:minmax(0,max-content) minmax(0,1fr);align-items:center;column-gap:14px}`,
    `${todas(">:not(h2):not([data-capa-fila])")}{grid-column:1/-1;min-width:0}`,
    `${todas(">h2")}{margin-bottom:0}`,
    `${todas(":not([data-capa-abierta])")}{margin-top:36px;padding:14px 16px;min-height:var(--capa-alto);border-radius:16px;background:#fff;box-shadow:0 1px 2px rgb(18 26 38/.05),0 10px 28px -18px rgb(18 26 38/.38)}`,
    `${plegada}+${plegada}{margin-top:10px}`,
    `${todas(":not([data-capa-abierta])>h2")}{font-size:19px;line-height:1.15;letter-spacing:-.02em}`,
    `${todas(":not([data-capa-abierta])>h2::before")}{display:inline-block;margin:0 10px 0 0;vertical-align:2px;font-size:11px}`,
    `${todas("[data-capa-abierta]>h2")}{margin-bottom:10px}`,
    `}`,
    `@media screen and (max-width:639px){`,
    `${todas(":not([data-capa-abierta])")}{grid-template-columns:minmax(0,1fr);align-content:start}`,
    `${todas("[data-capa-abierta]")}{grid-template-columns:minmax(0,1fr) auto}`,
    `}`,
  ].join("");
}

/**
 * LAS HERRAMIENTAS del chat «Pregúntale a tu carrera», con LISTA BLANCA y sobre
 * datos YA cargados (`DatosDelChat`): no leen la base ni la red, y no hay
 * búsqueda web. Diseño: DISENO-chatbot-y-entorno.md §2.
 *
 *   · `dato_de_la_prueba(campo)` — un campo de la ficha del catálogo;
 *   · `cerca_de(tipo, desde, max_km, abierto)` — sitios de `carreras_entorno`
 *     por distancia (en línea recta), y si abren un día a una hora
 *     (`horario-osm.ts`; lo dudoso sale «sin horario»);
 *   · `cifra_del_informe(clave)` — una cifra YA calculada del informe, con su
 *     regla y su grado;
 *   · `logistica(clave)` — dorsal, feria, consigna, cajones, transporte.
 *
 * Cada una devuelve:
 *   · `paraElModelo` — lo que sale de los DATOS: textos ya formateados
 *     («450 m», «domingo 21 de febrero de 2027»), SIN coordenadas,
 *     identificadores ni enlaces. De aquí (y solo de aquí) salen los números
 *     que la respuesta puede decir (`chat-validador.ts`): un número que el
 *     modelo no necesita no se le enseña, para que no pueda colarlo;
 *   · `eco` — lo que PIDIÓ el modelo y se le devuelve para que sepa qué se
 *     buscó (el radio, el día o la hora que puso él). El modelo lo lee
 *     (`loQueLeeElModelo`, bajo `lo_que_pediste`), pero NO es fuente de
 *     cifras: si lo fuera, el modelo se daría por buena cualquier cifra con
 *     solo pasarla en la entrada (`max_km: 2.5` → «2,5 geles por hora»);
 *   · `citas` — de dónde sale (URL de la ficha, «© OpenStreetMap
 *     contributors», la regla y su grado);
 *   · `tabla` — si es una lista, la tabla que pinta la hoja: la hace el
 *     CÓDIGO, nunca el modelo.
 *
 * LAS TOMAS (`cifra_del_informe("tomas")`, NUTRICION-TOMAS §7): cuándo y dónde
 * va cada toma (con la de ANTES DE LA SALIDA, `previa` del 6-dic: sus minutos,
 * sus gramos y «con agua que lleves», también en la primera fila de la tabla),
 * lo que se lleva, la cafeína DE LAS TOMAS (los mg de cada
 * producto, con su motivo si no hay) y si lo que da la carrera es lo que usa
 * (frase neutra, sin «te sirve» ni «probablemente»: `paraTiEnTexto`). El
 * modelo NO ve nombres, marcas, la entrada libre ni el texto oficial de la
 * organización: sale de `tomasParaLaIA` (solo el tipo y las cifras). Los
 * nombres van en la TABLA, que pinta el código para el atleta.
 *
 * FUERA A PROPÓSITO: la dosis de cafeína de antes de la salida (es una dosis:
 * está en el informe con sus condiciones, pero el chat no la repite), los litros y miligramos por hora
 * (no existen: el informe da bandas), el texto completo de la normativa y
 * cualquier `textos_oficiales`: es texto LITERAL del organizador, y lo que ve
 * el modelo lo puede citar. Pasan el resumen (con sus cifras) y la URL.
 *
 * Puro. Lo llama `chat-ia.ts`.
 */

import "server-only";

import { z } from "zod";

import { distanciaHaversineM, type Punto } from "@/lib/geo";

import { abiertoEn } from "./horario-osm";
import { NOMBRES_DE_LUGAR, type Cita, type DatosDelChat, type TablaDelChat } from "./chat-modelo";
import { consultaOculta } from "./motor/pintar-chat";
import { ATRIBUCION_OSM, fmtDistancia, TIPOS_DEL_ENTORNO, URL_ATRIBUCION_OSM, type LugarDelEntorno, type TipoDelEntorno } from "./entorno-del-informe";
import { fmtDia, fmtFecha, fmtRango, fmtRangoDeRitmo, fmtRitmo, marcadoresDelPlan, seccionDeLaCarga, textoDelEvento } from "./informe";
import { BLOQUES_DE_LOGISTICA, horarioDelDia, type BloqueDeLogistica } from "./logistica";
import type { EntradaDelCatalogo, TramoDelRecorrido } from "./modelo";
import type { PlanDelInforme } from "./plan";
import { filaDeLaCarrera, filasDeLasTomas, fmtMinutos, loQueLleva, TEXTOS_DE_LAS_TOMAS, textoDeLoQueLleva, TRAMO_DE_LA_TOMA } from "./pintar-tomas";
import type { ProductoDelPlan, TipoDeProducto } from "./productos";
import { fmtEntre } from "./rango";
import { sumarDias, type Grado, type MotivoSinCafeina, type Traza } from "./reglas";
import { tomasParaLaIA, type ComparacionDeLaCarrera, type TomasDelPlan } from "./tomas";

export interface ResultadoDeHerramienta {
  /** Lo que sale de los datos: la ÚNICA fuente de cifras del validador. */
  paraElModelo: Record<string, unknown>;
  /** Lo que pidió el modelo (radio, día, hora), devuelto como eco: lo lee, pero no cuenta como dato. */
  eco?: Record<string, unknown>;
  citas: Cita[];
  tabla: TablaDelChat | null;
}

/** Lo que recibe el modelo de una herramienta: los datos y, aparte, el eco de lo que pidió. */
export function loQueLeeElModelo(r: ResultadoDeHerramienta): Record<string, unknown> {
  return r.eco && Object.keys(r.eco).length > 0 ? { ...r.paraElModelo, lo_que_pediste: r.eco } : r.paraElModelo;
}

const SIN_DATO: ResultadoDeHerramienta = {
  paraElModelo: { hay: false, motivo: "no está en los datos de esta carrera" },
  citas: [],
  tabla: null,
};

/* ── Formatos ────────────────────────────────────────────────────────────── */

const num = (x: number, dec = 0) => x.toLocaleString("es-ES", { maximumFractionDigits: dec, useGrouping: false });

function fmtMetrosDeTramo(m: number, tramo: string): string {
  return tramo === "natacion" ? `${num(m)} m` : `${num(m / 1000, 3)} km`;
}

const GRADOS: Record<Grado, string> = { alta: "alta", moderada: "moderada", baja: "baja", muy_baja: "muy baja", ausente: "sin evidencia" };

function citaDeRegla(t: Traza): Cita {
  return { tipo: "regla", texto: `Regla ${t.regla} del informe · evidencia ${GRADOS[t.grado] ?? t.grado}`, url: null };
}

function anfitrion(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Web oficial";
  }
}

/** La URL de un dato de la ficha: la suya en `fuentes`, la de un hijo, o la web oficial. */
export function fuenteDe(c: Pick<EntradaDelCatalogo, "fuentes" | "web_oficial" | "guia_atleta_url">, claves: readonly string[]): string | null {
  for (const k of claves) {
    if (c.fuentes[k]) return c.fuentes[k]!;
    const hijo = Object.keys(c.fuentes)
      .sort()
      .find((x) => x.startsWith(`${k}.`));
    if (hijo) return c.fuentes[hijo]!;
  }
  return c.web_oficial ?? c.guia_atleta_url ?? null;
}

/** Solo https con anfitrión: lo demás (javascript:, http:, data:, «//x») no se enlaza. */
function urlSegura(url: string | null | undefined): string | null {
  if (typeof url !== "string" || !/^https:\/\/[^\s/]/i.test(url)) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function citaDeFicha(url: string | null | undefined): Cita {
  const segura = urlSegura(url);
  return { tipo: "ficha", texto: segura ? anfitrion(segura) : "Ficha de la carrera", url: segura };
}

/* ── 1. dato_de_la_prueba ────────────────────────────────────────────────── */

export const CAMPOS_DE_LA_PRUEBA = [
  "fecha",
  "hora_salida",
  "sede",
  "distancia",
  "recorrido_natacion",
  "recorrido_bici",
  "recorrido_carrera",
  "avituallamientos",
  "cortes",
  "normativa",
  "clima_tipico",
] as const;
export type CampoDeLaPrueba = (typeof CAMPOS_DE_LA_PRUEBA)[number];

const ESTADOS_DE_FECHA: Record<string, string> = {
  confirmada_oficial: "confirmada por la organización",
  confirmada_fuente_institucional: "confirmada por una fuente institucional",
  confirmada_nota_patrocinador: "anunciada por un patrocinador",
  confirmada_fuente_prensa: "publicada en prensa",
  confirmada_agregador: "publicada en un calendario de carreras",
  pendiente_anuncio: "pendiente de anuncio",
};

function tramoParaElModelo(t: TramoDelRecorrido, tramo: string): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (typeof t.distancia_m === "number") o.distancia = fmtMetrosDeTramo(t.distancia_m, tramo);
  if (typeof t.desnivel_positivo_m === "number") o.desnivel_positivo = `${num(t.desnivel_positivo_m)} m`;
  if (t.perfil) o.perfil = t.perfil;
  if (t.vueltas !== null && t.vueltas !== undefined) o.vueltas = String(t.vueltas);
  if (t.circuito) o.circuito = t.circuito;
  if (t.agua) o.agua = t.agua;
  if (typeof t.temperatura_agua_c === "number") o.temperatura_agua = `${num(t.temperatura_agua_c, 1)} °C`;
  if (t.neopreno_habitual !== null && t.neopreno_habitual !== undefined)
    o.neopreno = typeof t.neopreno_habitual === "boolean" ? (t.neopreno_habitual ? "habitual" : "no habitual") : t.neopreno_habitual;
  if (typeof t.drafting_permitido === "boolean") o.ir_a_rueda = t.drafting_permitido ? "permitido" : "prohibido";
  if (t.notas?.length) o.notas = t.notas.slice(0, 5);
  return o;
}

const NOMBRE_DE_TRAMO: Record<string, string> = { natacion: "Natación", bici: "Bici", carrera: "A pie" };

export function datoDeLaPrueba(d: DatosDelChat, campo: CampoDeLaPrueba): ResultadoDeHerramienta {
  const c = d.carrera;
  const conCita = (paraElModelo: Record<string, unknown>, claves: string[], tabla: TablaDelChat | null = null): ResultadoDeHerramienta => ({
    paraElModelo: { hay: true, carrera: c.nombre, ...paraElModelo },
    citas: [citaDeFicha(fuenteDe(c, claves))],
    tabla,
  });
  switch (campo) {
    case "fecha":
      if (!c.fecha) return SIN_DATO;
      return conCita({ fecha: fmtFecha(c.fecha), estado: ESTADOS_DE_FECHA[c.fecha_estado] ?? c.fecha_estado }, ["fecha"]);
    case "hora_salida":
      if (!c.hora_salida) return SIN_DATO;
      return conCita({ hora_salida: c.hora_salida, nota: "hora local de la primera salida" }, ["hora_salida"]);
    case "sede":
      if (!c.ciudad) return SIN_DATO;
      return conCita({ ciudad: c.ciudad, provincia: c.provincia, pais: c.pais }, ["ciudad", "sede"]);
    case "distancia": {
      const tramos = Object.entries(c.recorrido)
        .filter(([, t]) => typeof t?.distancia_m === "number")
        .map(([k, t]) => `${NOMBRE_DE_TRAMO[k] ?? k}: ${fmtMetrosDeTramo(t!.distancia_m!, k)}`);
      if (!c.distancia_oficial && tramos.length === 0) return SIN_DATO;
      return conCita({ distancia: c.distancia_oficial, tramos }, ["distancia_oficial", "recorrido"]);
    }
    case "recorrido_natacion":
    case "recorrido_bici":
    case "recorrido_carrera": {
      const tramo = campo.replace("recorrido_", "");
      const t = c.recorrido[tramo as keyof typeof c.recorrido];
      const o = t ? tramoParaElModelo(t, tramo) : {};
      if (Object.keys(o).length === 0) return SIN_DATO;
      return conCita({ tramo: NOMBRE_DE_TRAMO[tramo], ...o }, [`recorrido.${tramo}`, "recorrido"]);
    }
    case "avituallamientos": {
      const a = c.avituallamientos;
      const puntos = (a?.puntos ?? []).filter((p) => p.km || p.da.length > 0);
      const productos = Object.entries(a?.productos ?? {}).filter(([, v]) => v);
      if (puntos.length === 0 && productos.length === 0) return SIN_DATO;
      // Lo que da cada puesto frente a lo suyo (las tomas): el modelo, sin nombres; la tabla, con ellos.
      // Las tomas son de «Hidratos, bebida y sodio»: si el entrenador la ocultó, la columna no sale.
      const t = d.cifras?.plan?.tomas;
      const conSirve = !!t && t.carrera.length > 0 && !(d.ocultas ?? []).includes("nutricion");
      const filas = puntos.map((p) => [
        p.tramo ? (NOMBRE_DE_TRAMO[p.tramo] ?? p.tramo) : "—",
        p.km || "—",
        p.da.join(", ") || "—",
        ...(conSirve ? [comparacionesDelPuesto(t!, a?.productos_ref ?? [], p.da).map((c) => `${filaDeLaCarrera(c, t!.productos, t!.cafeina, "persona").dice}: ${paraTiEnTexto(c, t!)}`).join(" · ") || "—"] : []),
      ]);
      return conCita(
        {
          puntos: puntos.map((p) => ({ tramo: p.tramo ? NOMBRE_DE_TRAMO[p.tramo] : null, km: p.km, dan: p.da, nota: p.nota ?? undefined })),
          productos: Object.fromEntries(productos),
          lo_que_da_frente_a_lo_tuyo: conSirve ? comparacionesParaElModelo(t!) : undefined,
          nota: a?.nota ?? undefined,
        },
        ["avituallamientos"],
        filas.length > 0 ? { titulo: "Avituallamientos", columnas: ["Tramo", "Km", "Qué dan", ...(conSirve ? ["Para ti"] : [])], filas } : null,
      );
    }
    case "cortes": {
      // Los `textos_oficiales` son literales del organizador: no van al modelo (ver la cabecera).
      const k = c.cortes;
      if (!k?.resumen && !(k?.textos_oficiales?.length)) return SIN_DATO;
      const o = k.resumen ? { resumen: k.resumen } : { resumen: null, donde: "la organización publica los cortes en su texto oficial (enlazado debajo)" };
      return { ...conCita(o, ["cortes"]), citas: [citaDeFicha(k.url ?? fuenteDe(c, ["cortes"]))] };
    }
    case "normativa":
      if (!c.normativa_resumen) return SIN_DATO;
      return { ...conCita({ resumen: c.normativa_resumen.slice(0, 1500) }, ["normativa"]), citas: [citaDeFicha(c.normativa_url ?? fuenteDe(c, ["normativa"]))] };
    case "clima_tipico": {
      const k = c.clima_tipico;
      if (!k) return SIN_DATO;
      const o: Record<string, unknown> = { que_es: "lo típico de ese mes en la sede, no una previsión" };
      if (k.mes) o.mes = k.mes;
      if (typeof k.aire_max_c === "number") o.maxima = `${num(k.aire_max_c, 1)} °C`;
      if (typeof k.aire_min_c === "number") o.minima = `${num(k.aire_min_c, 1)} °C`;
      if (typeof k.agua_c === "number") o.agua = `${num(k.agua_c, 1)} °C`;
      if (typeof k.humedad_pct === "number") o.humedad = `${num(k.humedad_pct)} %`;
      if (typeof k.viento_kmh === "number") o.viento = `${num(k.viento_kmh)} km/h`;
      if (Object.keys(o).length <= 2) return SIN_DATO;
      return conCita(o, ["clima_tipico"]);
    }
  }
}

/* ── 2. cerca_de ─────────────────────────────────────────────────────────── */

export const PUNTOS_DE_PARTIDA = ["salida", "meta", "sede"] as const;
export type PuntoDePartida = (typeof PUNTOS_DE_PARTIDA)[number];

export interface EntradaDeCercaDe {
  tipo: TipoDelEntorno;
  /** salida · meta · sede, o el nombre de un sitio del entorno («Hotel Colón»). */
  desde?: string | null;
  max_km?: number | null;
  /** Un día (dia_antes · dia_carrera · AAAA-MM-DD) y, si se quiere, una hora HH:MM. */
  abierto?: { dia: string; hora?: string | null } | null;
  limite?: number | null;
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

interface Origen {
  punto: Punto | null;
  /** Si no hay punto: las filas medidas desde aquí valen tal cual. */
  referencia: "salida" | "sede" | null;
  etiqueta: string;
}

function origenDe(d: DatosDelChat, desde: string): Origen | null {
  const c = d.carrera;
  const sede: Origen = {
    punto: c.lat !== null && c.lon !== null ? { lat: c.lat, lon: c.lon } : null,
    referencia: "sede",
    etiqueta: c.ciudad ? `el centro de ${c.ciudad}` : "el centro de la sede",
  };
  const clave = sinTildes(desde);
  if (clave === "salida" || clave === "meta") {
    const p = d.carrera.logistica?.[clave];
    if (p && p.lat !== null && p.lon !== null) {
      return { punto: { lat: p.lat, lon: p.lon }, referencia: null, etiqueta: `la ${clave}${p.lugar ? ` (${p.lugar})` : ""}` };
    }
    // Sin la salida situada, las filas que se midieron DESDE la salida valen; si no, la sede, y se dice.
    if (clave === "salida" && d.entorno.some((l) => l.referencia === "salida")) {
      return { punto: null, referencia: "salida", etiqueta: `la salida${p?.lugar ? ` (${p.lugar})` : ""}` };
    }
    return { ...sede, etiqueta: `${sede.etiqueta} (no tenemos situada la ${clave})` };
  }
  if (clave === "sede" || clave === "") return sede;
  const lugar = d.entorno.find((l) => sinTildes(l.nombre) === clave) ?? d.entorno.find((l) => sinTildes(l.nombre).includes(clave));
  return lugar ? { punto: { lat: lugar.lat, lon: lugar.lon }, referencia: null, etiqueta: lugar.nombre } : null;
}

function distanciaDesde(o: Origen, l: LugarDelEntorno): number | null {
  if (o.punto) return distanciaHaversineM(o.punto, l);
  return o.referencia && l.referencia === o.referencia ? l.distancia_m : null;
}

function diaPedido(d: DatosDelChat, dia: string): string | null {
  const f = d.carrera.fecha;
  if (dia === "dia_carrera") return f;
  if (dia === "dia_antes") return f ? sumarDias(f, -1) : null;
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : null;
}

const RADIO_POR_DEFECTO_KM = 3;
const RADIO_MAXIMO_KM = 10;

export function cercaDe(d: DatosDelChat, e: EntradaDeCercaDe): ResultadoDeHerramienta {
  const nombre = NOMBRES_DE_LUGAR[e.tipo];
  if (!nombre) return { ...SIN_DATO, paraElModelo: { hay: false, motivo: "no busco ese tipo de sitio" } };
  const origen = origenDe(d, e.desde ?? "salida");
  // Sin repetir lo que escribió el modelo: volvería como «dato» (`desde: "500 ml"`).
  if (!origen) return { ...SIN_DATO, paraElModelo: { hay: false, motivo: "no encuentro ese sitio" } };
  const maxKm = Math.min(Math.max(e.max_km ?? RADIO_POR_DEFECTO_KM, 0.1), RADIO_MAXIMO_KM);
  const limite = Math.min(Math.max(Math.round(e.limite ?? 5), 1), 8);
  const fecha = e.abierto ? diaPedido(d, e.abierto.dia) : null;
  if (e.abierto && !fecha) return { ...SIN_DATO, paraElModelo: { hay: false, motivo: "no sé qué día es ese" } };
  const hora = e.abierto?.hora && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.abierto.hora) ? e.abierto.hora : null;

  const cerca = d.entorno
    .filter((l) => l.tipo === e.tipo)
    .map((l) => ({ l, m: distanciaDesde(origen, l) }))
    .filter((x): x is { l: LugarDelEntorno; m: number } => x.m !== null && x.m <= maxKm * 1000)
    .sort((a, b) => a.m - b.m || a.l.nombre.localeCompare(b.l.nombre, "es"))
    .map((x) => ({ ...x, h: fecha ? abiertoEn(x.l.datos.horario, fecha, hora) : null }));

  const abiertos = fecha ? cerca.filter((x) => x.h!.estado === "abierto") : cerca;
  const sinHorario = fecha ? cerca.filter((x) => x.h!.estado === "desconocido") : [];
  const cerrados = fecha ? cerca.filter((x) => x.h!.estado === "cerrado").length : 0;
  const elegidos = [...abiertos, ...sinHorario].slice(0, limite);

  // `medido_desde` sale de los datos (la salida, la meta, la sede o un sitio del entorno), nunca del texto del modelo.
  const criterio: Record<string, unknown> = {
    hay: elegidos.length > 0,
    que: nombre.varios,
    medido_desde: origen.etiqueta,
    distancia: "en línea recta",
  };
  // Lo que puso el modelo (radio, una fecha suya, la hora) va al eco; lo que pone el código (el radio por
  // defecto, el día de la carrera o el de antes, sacados de la ficha) sí es dato.
  const eco: Record<string, unknown> = {};
  if (e.max_km === null || e.max_km === undefined) criterio.radio = `${num(maxKm, 1)} km`;
  else eco.radio = `${num(maxKm, 1)} km`;
  if (fecha) {
    if (e.abierto!.dia === "dia_carrera" || e.abierto!.dia === "dia_antes") criterio.dia = fmtFecha(fecha);
    else eco.dia = fmtFecha(fecha);
    if (hora) eco.hora = hora;
    criterio.cerrados_ese_dia = cerrados;
    criterio.sin_horario = sinHorario.length;
  }
  if (e.tipo === "farmacia" || e.tipo === "urgencias") criterio.emergencias = "En una emergencia, llama al 112.";

  const estadoTexto = (x: (typeof elegidos)[number]): string => {
    if (!x.h || x.h.estado === "desconocido") return "sin horario";
    const base = x.h.franjas.length > 0 ? x.h.franjas.join(" y ") : "cerrado";
    return x.h.salvoFestivo ? `${base} (salvo festivo)` : base;
  };
  const lugares = elegidos.map((x) => {
    const o: Record<string, unknown> = { nombre: x.l.nombre, distancia: fmtDistancia(x.m) };
    if (fecha) o.ese_dia = estadoTexto(x);
    if (x.l.datos.estrellas) o.estrellas = `${x.l.datos.estrellas} estrellas`;
    if (x.l.datos.direccion) o.direccion = x.l.datos.direccion;
    if (x.l.datos.web) o.tiene_web = true;
    return o;
  });

  const conEstrellas = e.tipo === "hotel" && elegidos.some((x) => x.l.datos.estrellas);
  const columnas = ["Nombre", "Distancia", ...(fecha ? [hora ? `${fmtFecha(fecha, false)}, ${hora}` : fmtFecha(fecha, false)] : []), ...(conEstrellas ? ["Estrellas"] : [])];
  const filas = elegidos.map((x) => [
    x.l.nombre,
    fmtDistancia(x.m),
    ...(fecha ? [estadoTexto(x)] : []),
    ...(conEstrellas ? [x.l.datos.estrellas ? "★".repeat(Math.round(x.l.datos.estrellas)) : "—"] : []),
  ]);
  const titulo = `${nombre.varios[0]!.toUpperCase()}${nombre.varios.slice(1)} a menos de ${num(maxKm, 1)} km de ${origen.etiqueta}`;
  return {
    paraElModelo: { ...criterio, lugares },
    ...(Object.keys(eco).length > 0 ? { eco } : {}),
    citas: elegidos.length > 0 ? [{ tipo: "osm", texto: ATRIBUCION_OSM, url: URL_ATRIBUCION_OSM }] : [],
    tabla: filas.length > 0 ? { titulo, columnas, filas } : null,
  };
}

/* ── 3. cifra_del_informe ────────────────────────────────────────────────── */

export const CLAVES_DE_CIFRA = [
  "hidratos",
  "bandas",
  "ritmo",
  "duracion",
  "afinamiento",
  "carga",
  "intestino",
  "calor",
  "calendario",
  "tiempo",
  "tomas",
] as const;
export type ClaveDeCifra = (typeof CLAVES_DE_CIFRA)[number];

export function cifraDelInforme(d: DatosDelChat, clave: ClaveDeCifra): ResultadoDeHerramienta {
  const plan: PlanDelInforme | null | undefined = d.cifras?.plan;
  if (!plan) return SIN_DATO;
  const m = marcadoresDelPlan(plan, d.carrera);
  const con = (o: Record<string, unknown>, trazas: Traza[], tabla: TablaDelChat | null = null): ResultadoDeHerramienta => {
    const limpio = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
    if (Object.keys(limpio).length === 0) return SIN_DATO;
    return { paraElModelo: { hay: true, del_informe: true, ...limpio }, citas: trazas.map(citaDeRegla), tabla };
  };
  switch (clave) {
    case "hidratos":
      if (plan.hidratos.tipo === "nada") return con({ en_carrera: "no hace falta tomar hidratos durante esta prueba" }, [plan.hidratos]);
      if (plan.hidratos.tipo === "poco") return con({ en_carrera: "pequeñas cantidades o enjuague, sin gramos por hora" }, [plan.hidratos]);
      return con({ en_carrera: m.hidratos, en_la_bici: m.hidratos_bici, a_pie: m.hidratos_carrera }, [plan.hidratos]);
    case "bandas":
      if (!plan.bebida.banda && !plan.sodio.banda) {
        return plan.bebida.motivo === "menos_de_60_min" ? con({ bandas: "en pruebas de menos de una hora el informe no da banda" }, [plan.bebida]) : SIN_DATO;
      }
      return con(
        {
          hidratacion: m.banda_bebida ? `banda ${m.banda_bebida}` : undefined,
          sodio: m.banda_sodio ? `banda ${m.banda_sodio}` : undefined,
          aviso: "son bandas generales (baja, moderada, alta), no litros ni miligramos por hora",
        },
        [plan.bebida, plan.sodio],
      );
    case "ritmo":
      if (!plan.ritmo.aplica) {
        const porQue =
          plan.ritmo.motivo === "triatlon"
            ? "en triatlón el informe no da ritmo a pie: acuérdalo con tu entrenador"
            : "el informe no da ritmo sin una marca reciente o un tiempo objetivo";
        return con({ ritmo: porQue }, [plan.ritmo]);
      }
      return con(
        {
          ritmo: m.ritmo,
          // La meta como RANGO, que ya lleva el margen del plan (R7.banda_objetivo_s): la única forma de decirlo, sin un
          // «±» aparte (QA 4-dic). La incertidumbre es lo que falla CUALQUIER predicción de maratón, no un margen (QA 2-dic).
          tiempo_previsto: m.tiempo_previsto,
          error_de_cualquier_prediccion: m.incertidumbre,
          // El plan de ritmo (pc-reglas-1.3: desnivel y viento a su paso), el mismo de su informe; antes, las dos mitades.
          por_tramos: plan.ritmo_por_tramos?.aplica
            ? plan.ritmo_por_tramos.tramos.map(
                (t) =>
                  `km ${num(t.desde_km, 1)}–${num(t.hasta_km, 1)}: ${fmtRitmo(t.s_km)}${t.tipo !== "llano" ? ` (${t.tipo === "subida" ? "sube" : "baja"} ${num(Math.abs(t.pendiente_pct), 1)} %)` : ""}${t.viento === "cara" ? ", viento de cara" : t.viento === "favor" ? ", viento a favor" : ""}`,
              )
            : plan.ritmo.tramos.map((t) => `km ${num(t.desde_km, 1)}–${num(t.hasta_km, 1)}: ${fmtRangoDeRitmo(t.s_km)}`),
        },
        plan.ritmo_por_tramos?.aplica ? [plan.ritmo, plan.ritmo_por_tramos] : [plan.ritmo],
      );
    case "duracion":
      return con({ duracion_estimada: m.duracion }, [plan.duracion]);
    case "afinamiento":
      if (!plan.afinamiento.aplica) return SIN_DATO;
      return con({ dias: m.dias_afinamiento, recorte_de_volumen: m.recorte_volumen, intensidad: "la misma" }, [plan.afinamiento]);
    case "carga": {
      // pc-reglas-1.4: LO MISMO que su informe (`seccionDeLaCarga`, un sitio): la decisión, sus comidas y el
      // desayuno del día D. El chat no lo recalcula ni lo ajusta a lo que comió (VALIDACION-PLAN-COMIDAS C5).
      const sc = seccionDeLaCarga(plan, d.carrera.fecha);
      if (!sc) {
        if (!plan.carga.aplica) return con({ carga: "esta prueba no necesita carga de hidratos" }, [plan.carga]);
        return con({ horas: m.horas_carga, cantidad: fmtRango(plan.carga.gkg_dia, "g de hidratos por kilo y día") }, [plan.carga]);
      }
      const tabla: TablaDelChat | null = sc.filas.length
        ? { titulo: sc.titulo, columnas: ["Día", "Hora", "Comida", "Hidratos", "Por ejemplo"], filas: sc.filas.map((f) => [f.dia, f.hora, f.comida, f.g, f.ejemplos.join(" o ")]) }
        : null;
      return con(
        {
          carga: sc.decision.join(" "),
          comidas: sc.filas.length ? sc.filas.map((f) => `${f.dia}, ${f.hora}, ${f.comida.toLowerCase()}: ${f.g} de hidratos`) : undefined,
          en_general: sc.generales.length ? sc.generales.map((g) => `${g.que}: ${g.valor}`) : undefined,
          desayuno: sc.desayuno.join(" "),
          aviso: plan.carga.aplica ? "reparto orientativo de la parte de hidratos: suma, no cambies; el resto de cada comida, como siempre" : undefined,
        },
        [plan.carga, plan.comida_previa],
        tabla,
      );
    }
    case "intestino":
      if (!plan.intestino.aplica) return SIN_DATO;
      return con(
        { empieza: m.dia_intestino, subir_hasta: plan.intestino.subir_hasta_gh ? `${plan.intestino.subir_hasta_gh} g/h` : undefined },
        [plan.intestino],
      );
    case "calor":
      if (!plan.calor.aplica) return SIN_DATO;
      return con({ empieza: m.dia_calor, sesiones: fmtRango(plan.calor.min_sesion, "min") }, [plan.calor]);
    case "calendario": {
      const filas: string[][] = [];
      const reglas: Traza[] = [];
      for (const dia of plan.calendario) {
        for (const ev of dia.eventos) {
          if (ev.clave === "cafeina") continue;
          filas.push([fmtDia(dia.dia), fmtFecha(dia.fecha, false), textoDelEvento(ev.clave, plan, d.carrera)]);
          if (!reglas.some((r) => r.regla === ev.regla)) reglas.push(ev);
        }
      }
      if (filas.length === 0) return SIN_DATO;
      return con({ dias: filas.map(([dd, f, t]) => `${dd} (${f}): ${t}`) }, reglas, { titulo: "Tu calendario", columnas: ["Día", "Fecha", "Qué toca"], filas });
    }
    case "tomas":
      return tomasDelChat(plan);
    case "tiempo": {
      const k = d.cifras?.clima;
      if (!k) return SIN_DATO;
      return con(
        {
          origen: k.origen === "prevision" ? "previsión del tiempo" : "lo típico del mes (aún no hay previsión)",
          maxima: typeof k.aire_max_c === "number" ? `${num(k.aire_max_c, 1)} °C` : undefined,
          minima: typeof k.aire_min_c === "number" ? `${num(k.aire_min_c, 1)} °C` : undefined,
          agua: typeof k.agua_c === "number" ? `${num(k.agua_c, 1)} °C` : undefined,
          humedad: typeof k.humedad_pct === "number" ? `${num(k.humedad_pct)} %` : undefined,
          viento: typeof k.viento_kmh === "number" ? `${num(k.viento_kmh)} km/h` : undefined,
        },
        [plan.clima],
      );
    }
  }
}

/* ── 3b. Las tomas (`cifra_del_informe("tomas")`, NUTRICION-TOMAS §7) ────── */

const TIPO_DE_PRODUCTO: Record<TipoDeProducto, string> = { gel: "gel", bebida: "bebida", barrita: "barrita", gominola: "gominolas" };

/** Lo que ve el MODELO de un producto: su tipo, nunca su nombre ni su marca (`tomasParaLaIA`). */
const tipoParaElModelo = (p: ProductoDelPlan | undefined) =>
  p ? `${TIPO_DE_PRODUCTO[p.tipo]}${p.cafeina_mg ? " con cafeína" : ""}${p.origen === "libre" ? " (escrito por ti)" : ""}` : "producto sin identificar";

const POR_QUE_SIN_CAFEINA: Record<MotivoSinCafeina, string> = {
  no_quiere: "no quieres cafeína en carrera",
  no_probada: "no la has probado en entrenos",
  menor: "menores de 18, sin cafeína",
  sin_respuesta: "no dijiste si la quieres",
};

const AVISO_DE_LAS_TOMAS: Record<TomasDelPlan["avisos"][number], string> = {
  no_llega: "con lo que llevas no llegas a tu banda: háblalo con tu entrenador",
  hueco_largo: "hay un hueco largo entre dos tomas",
  cafeina_por_encima_del_tope: "un producto lleva más cafeína que el tope: no entra",
  cafeina_sin_dato: "de un producto no se sabe cuánta cafeína lleva: no entra",
  producto_sin_verificar: "un producto está sin verificar: no entra",
  producto_con_cafeina_sin_permiso: "un producto lleva cafeína y no hay cafeína para ti: no entra",
  bebida_no_cuenta: "la bebida no entra en el reparto: bebe según la sed",
};

/**
 * Lo que da la carrera frente a lo suyo, en una frase NEUTRA (P2: solo cuenta
 * si es el que usa). Sin «te sirve / no te sirve» ni «probablemente» delante de
 * una marca (validación legal 29-nov, VALIDACION-SALUD-CONSUMO §9, LCD arts.
 * 9-10): el atleta solo lee el texto literal de la organización y esta frase,
 * la MISMA que el informe (`filaDeLaCarrera`, `pintar-tomas.ts`). No lleva nombres.
 */
function paraTiEnTexto(c: ComparacionDeLaCarrera, t: TomasDelPlan): string {
  return filaDeLaCarrera(c, t.productos, t.cafeina, "persona").porque;
}

/** Lo que da la carrera frente a lo suyo, para el MODELO: sin nombres ni texto oficial (`tomasParaLaIA`). */
function comparacionesParaElModelo(t: TomasDelPlan): Array<Record<string, unknown>> {
  const ia = tomasParaLaIA(t);
  return ia.carrera.map((c) => {
    const p = c.producto !== null ? ia.productos[c.producto] : undefined;
    return {
      tramo: NOMBRE_DE_TRAMO[c.tramo],
      km: c.km.map((k) => num(k, 1)),
      que: tipoParaElModelo(p),
      hidratos: p?.verificado && p.hidratos_g !== null ? `${num(p.hidratos_g, 1)} g` : undefined,
      cafeina: p?.cafeina_mg ? `${p.cafeina_mg} mg` : undefined,
      para_ti: paraTiEnTexto(c, ia),
    };
  });
}

/** Lo que da UN puesto (por su texto `da`) de lo que compara el plan; con el texto oficial, para la tabla. */
function comparacionesDelPuesto(t: TomasDelPlan, refs: ReadonlyArray<{ da: string; texto_oficial: string }>, da: readonly string[]): ComparacionDeLaCarrera[] {
  const textos = new Set(refs.filter((r) => da.some((x) => sinTildes(x) === sinTildes(r.da))).map((r) => r.texto_oficial));
  return t.carrera.filter((c, i, xs) => textos.has(c.texto_oficial) && xs.findIndex((x) => x.texto_oficial === c.texto_oficial) === i);
}

const ESTADO_DE_LAS_TOMAS: Record<TomasDelPlan["estado"], string> = {
  plan: "hay tomas",
  nada: "en esta prueba no hace falta tomar hidratos",
  poco: "pequeñas cantidades o enjuague, sin tomas",
  sin_datos: "sin datos para repartir tomas",
  sin_tiempo: "sin tomas: falta el tiempo previsto",
  sin_productos: "sin tomas: no hay productos tuyos que entren en el reparto",
};

/**
 * Las tomas del informe. Al MODELO, de `tomasParaLaIA` (tipo y cifras, sin
 * nombres); la TABLA, con los nombres de los datos. La cafeína: la de las
 * tomas (mg de cada producto y el total) o su motivo; nunca la dosis de antes
 * de la salida ni un tope que se pueda leer como dosis.
 */
function tomasDelChat(plan: PlanDelInforme): ResultadoDeHerramienta {
  const t = plan.tomas;
  if (!t) return SIN_DATO;
  if (t.estado !== "plan" && t.carrera.length === 0 && t.tambien_llevas.length === 0) return SIN_DATO;
  const ia = tomasParaLaIA(t);
  const triatlon = t.tramos.length > 1;
  const tramoDe = (x: string) => (x === "bici" ? "bici" : triatlon ? "carrera a pie" : "en carrera");

  const paraElModelo: Record<string, unknown> = {
    hay: true,
    del_informe: true,
    estado: ESTADO_DE_LAS_TOMAS[t.estado],
    tramos: ia.tramos.map((tr) => ({
      tramo: tramoDe(tr.tramo),
      banda: fmtRango(tr.banda_g_h, "g/h"),
      con_lo_que_llevas: `${tr.conseguido_g_h} g/h`,
      tomas: tr.tomas.map((x) => ({
        km: x.km_publicado ?? (x.km !== null ? num(x.km, 1) : undefined),
        tiempo: `${fmtEntre(fmtMinutos(x.min.min), fmtMinutos(x.min.max))}${tr.tramo === "bici" ? " de bici" : triatlon ? " a pie" : " de carrera"}`,
        que: tipoParaElModelo(ia.productos[x.producto]),
        de: x.de === "carrera" ? "del puesto (es el tuyo)" : "lo llevas tú",
        hidratos: `${num(x.g, 1)} g`,
        cafeina: x.cafeina_mg > 0 ? `${x.cafeina_mg} mg` : undefined,
      })),
    })),
    // La de antes de la salida (D3, 6-dic): cuenta en la banda y en lo que lleva.
    antes_de_la_salida: ia.previa
      ? {
          cuando: `${ia.previa.min_antes} min antes de la salida`,
          que: tipoParaElModelo(ia.productos[ia.previa.producto]),
          hidratos: `${num(ia.previa.g, 1)} g`,
          cafeina: ia.previa.cafeina_mg > 0 ? `${ia.previa.cafeina_mg} mg` : undefined,
          agua: "con agua que lleves",
        }
      : undefined,
    llevar: ia.llevar.map((l) => `${l.unidades} × ${tipoParaElModelo(ia.productos[l.producto])}`),
    no_entran: ia.tambien_llevas.map((i) => tipoParaElModelo(ia.productos[i])),
    cafeina: t.cafeina.aplica
      ? { en_tus_tomas: t.cafeina.total_mg > 0 ? `${t.cafeina.total_mg} mg` : "ninguna", desde_el_km: t.cafeina.desde_km !== null ? num(t.cafeina.desde_km, 1) : undefined }
      : { en_tus_tomas: "sin cafeína", por_que: POR_QUE_SIN_CAFEINA[t.cafeina.motivo ?? "sin_respuesta"] },
    lo_que_da_la_carrera: comparacionesParaElModelo(t),
    avisos: t.avisos.map((a) => AVISO_DE_LAS_TOMAS[a]),
  };

  // La tabla del atleta: las tomas, con los nombres de sus datos (la pinta el código, no el modelo).
  const conCafeina = t.tramos.some((x) => x.tomas.some((m) => m.cafeina_mg > 0));
  // La de antes de la salida va la primera, y dice que es con agua que lleve (`TEXTOS_DE_LAS_TOMAS.previa`).
  const filas = filasDeLasTomas(t).map((f, i) => [
    f.km,
    `${f.hora}${triatlon ? ` ${TRAMO_DE_LA_TOMA[f.tramo]}` : ""}`,
    i === 0 && t.previa ? `${f.que}. ${TEXTOS_DE_LAS_TOMAS.previa}` : f.que,
    f.hidratos,
    ...(conCafeina ? [f.cafeina ?? "—"] : []),
  ]);
  const llevar = loQueLleva(t).map(textoDeLoQueLleva).join(" · ");
  const tabla: TablaDelChat | null =
    filas.length > 0 ? { titulo: llevar ? `Tus tomas · llevas ${llevar}` : "Tus tomas", columnas: ["Km", "Tiempo", "Qué", "Hidr.", ...(conCafeina ? ["Cafeína"] : [])], filas } : null;
  return { paraElModelo, citas: [citaDeRegla(t), ...(conCafeina ? [citaDeRegla(plan.cafeina)] : [])], tabla };
}

/* ── 4. logistica ────────────────────────────────────────────────────────── */

export function logisticaDeLaCarrera(d: DatosDelChat, clave: BloqueDeLogistica): ResultadoDeHerramienta {
  const c = d.carrera;
  const l = c.logistica;
  const url = (propia: string | null | undefined) => propia ?? fuenteDe(c, [`logistica.${clave}`, "logistica"]);
  const con = (o: Record<string, unknown>, propia: string | null | undefined, tabla: TablaDelChat | null = null): ResultadoDeHerramienta => {
    const limpio = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
    if (Object.keys(limpio).length === 0) return SIN_DATO;
    return { paraElModelo: { hay: true, ...limpio }, citas: [citaDeFicha(url(propia))], tabla };
  };
  switch (clave) {
    case "salida":
    case "meta":
      return con({ lugar: l?.[clave]?.lugar }, null);
    case "dorsal": {
      const b = l?.dorsal;
      if (!b) return SIN_DATO;
      const filas = b.dias.map((x) => [fmtFecha(x.fecha), horarioDelDia(x)]);
      return con(
        { lugar: b.lugar, direccion: b.direccion, dias: filas.map(([f, h]) => `${f}: ${h}`) },
        b.url,
        filas.length > 0 ? { titulo: `Recogida del dorsal${b.lugar ? ` · ${b.lugar}` : ""}`, columnas: ["Día", "Horario"], filas } : null,
      );
    }
    case "feria":
      return con({ nombre: l?.feria?.nombre, lugar: l?.feria?.lugar }, l?.feria?.url);
    case "consigna":
      return con({ lugar: l?.consigna?.lugar, abre_a_las: l?.consigna?.abre, abierta_hasta: l?.consigna?.hasta, cierra_a_las: l?.consigna?.cierre }, l?.consigna?.url);
    case "cajones": {
      const oleadas = l?.cajones?.oleadas ?? [];
      const filas = oleadas.map((o) => [String(o.n), o.hora, o.marca_desde && o.marca_hasta ? `${o.marca_desde}–${o.marca_hasta}` : o.marca_hasta ? `hasta ${o.marca_hasta}` : o.marca_desde ? `desde ${o.marca_desde}` : "—"]);
      return con(
        { abren_a_las: l?.cajones?.abre, cierran_a_las: l?.cajones?.cierre, oleadas: filas.length > 0 ? filas.map(([n, h, m]) => `oleada ${n}: ${h} (marca ${m})`) : undefined },
        l?.cajones?.url,
        filas.length > 0 ? { titulo: "Oleadas de la salida", columnas: ["Oleada", "Sale", "Marca acreditada"], filas } : null,
      );
    }
    case "transporte":
      return con({ nota: l?.transporte?.nota }, l?.transporte?.url);
    case "encuentro":
      return con({ puntos: l?.encuentro?.puntos.map((p) => `${p.nombre}: ${p.lugar}`) }, l?.encuentro?.url);
    case "llegada":
    case "antes_de_salir":
    case "tras_la_meta": {
      const hechos = l?.[clave]?.hechos ?? [];
      return con({ hechos: hechos.length > 0 ? hechos.map((h) => h.texto) : undefined }, hechos[0]?.url ?? null);
    }
  }
}

/* ── Las entradas, con su esquema (lo que el modelo puede pedir) ─────────── */

/** El nombre de sitio más largo que se acepta en `desde`: el mismo tope que el de un nombre del entorno (`lugarDeFila`). */
export const LARGO_MAXIMO_DESDE = 200;

export const ESQUEMAS_DE_ENTRADA = {
  dato_de_la_prueba: z.object({ campo: z.enum(CAMPOS_DE_LA_PRUEBA).describe("Qué dato de la ficha de la carrera.") }),
  cerca_de: z.object({
    tipo: z.enum(TIPOS_DEL_ENTORNO).describe("Qué se busca (atraccion = sitios para ver)."),
    // Con largo máximo: la entrada se guarda en `chat_carrera_mensajes.herramientas` (CHECK de 32 KB).
    desde: z.string().max(LARGO_MAXIMO_DESDE).optional().describe("Desde dónde: salida, meta, sede, o el nombre exacto de un sitio que ya salió. Por defecto, la salida."),
    max_km: z.number().optional().describe("Radio en km (hasta 10). Por defecto, 3."),
    abierto: z
      .object({
        dia: z.string().max(12).describe("dia_carrera, dia_antes o una fecha AAAA-MM-DD."),
        hora: z.string().max(5).optional().describe("HH:MM, hora local. Sin hora: si abre en algún momento ese día."),
      })
      .optional()
      .describe("Solo si se pregunta si abre un día."),
    limite: z.number().optional().describe("Cuántos como mucho (hasta 8). Por defecto, 5."),
  }),
  cifra_del_informe: z.object({ clave: z.enum(CLAVES_DE_CIFRA).describe("Qué cifra del informe del atleta.") }),
  logistica: z.object({ clave: z.enum(BLOQUES_DE_LOGISTICA).describe("Qué bloque de la logística oficial.") }),
} as const;

export type NombreDeHerramienta = keyof typeof ESQUEMAS_DE_ENTRADA;
export const NOMBRES_DE_HERRAMIENTA = Object.keys(ESQUEMAS_DE_ENTRADA) as NombreDeHerramienta[];

export const DESCRIPCIONES: Record<NombreDeHerramienta, string> = {
  dato_de_la_prueba: "Un dato de la ficha oficial de la carrera: fecha, hora de salida, sede, distancia, recorrido por tramo, avituallamientos, cortes, normativa o el clima típico del mes.",
  cerca_de: "Sitios cerca (OpenStreetMap), ordenados por distancia en línea recta: hoteles, supermercados, farmacias, urgencias, estaciones, aparcamientos, fuentes, parques y sitios para ver. Puede decir si abren un día a una hora.",
  cifra_del_informe:
    "Una cifra YA calculada del informe del atleta (hidratos por hora, bandas de hidratación y sodio, ritmo, duración, afinamiento, carga, entrenar el intestino, calor, el calendario, el tiempo o sus tomas: cuándo y en qué km toma cada cosa, qué lleva, la cafeína de sus tomas y si lo que da la carrera le sirve), con su regla.",
  logistica: "La logística oficial: dónde están la salida y la meta, la recogida del dorsal, la feria, la consigna, el cierre de cajones y el transporte.",
};

/** Ejecuta una herramienta por su nombre con una entrada ya validada por su esquema. */
export function ejecutar(d: DatosDelChat, nombre: NombreDeHerramienta, entrada: unknown): ResultadoDeHerramienta {
  // Lo que el entrenador ocultó en el informe aprobado, el chat no lo cuenta (MOTOR-UNICO §2.5;
  // las tomas van con «Hidratos, bebida y sodio»: `seccionDeLaConsulta`, motor/pintar-chat.ts).
  if (consultaOculta(d, nombre, entrada)) return SIN_DATO;
  switch (nombre) {
    case "dato_de_la_prueba":
      return datoDeLaPrueba(d, (entrada as { campo: CampoDeLaPrueba }).campo);
    case "cerca_de":
      return cercaDe(d, entrada as EntradaDeCercaDe);
    case "cifra_del_informe":
      return cifraDelInforme(d, (entrada as { clave: ClaveDeCifra }).clave);
    case "logistica":
      return logisticaDeLaCarrera(d, (entrada as { clave: BloqueDeLogistica }).clave);
  }
}

import { distanciaHaversineM } from "@/lib/geo";

import { ordenarParaElAtleta, type Instalacion, type Vaso } from "./tipos";
import { parsearEquipamiento } from "./texto-libre";
import centrosMadrid from "./__fixtures__/madrid-polideportivos.json";

/**
 * Capa de FICHA: le pega a cada instalación del mapa lo que el mapa no sabe.
 *
 * Hoy cubre Madrid capital (63 centros con piscina del dataset 200186 del
 * Ayuntamiento). La forma del módulo está pensada para que añadir Andalucía,
 * Euskadi o Tenerife —que publican censo equivalente— sea añadir un fichero a
 * `CENSOS`, no reescribir nada.
 *
 * Que la v1 sea Madrid no es una excusa: es que la ficha SOLO existe donde hay
 * portal de datos abiertos. Fuera de ahí el atleta verá la instalación en el
 * mapa sin horario ni medida del vaso, y la interfaz tiene que decirlo tal
 * cual en vez de disimular el hueco.
 */

type CentroMunicipal = {
  pk: string;
  nombre: string;
  horario: string | null;
  equipamiento: string;
  web: string | null;
  lat: number;
  lon: number;
  telefono: string | null;
};

type Censo = {
  /** Prefijo de la referencia de fuente: `madrid:200186:10183549`. */
  id: string;
  centros: CentroMunicipal[];
};

const CENSOS: Censo[] = [
  { id: "madrid:200186", centros: centrosMadrid as CentroMunicipal[] },
];

/**
 * Palabras que aparecen en casi todos los nombres oficiales y no distinguen
 * nada: «Centro Deportivo Municipal Alcántara» y «Polideportivo Alcántara»
 * son el mismo sitio, y lo único que lo dice es «Alcántara».
 */
const RELLENO =
  /^(centro|centros|deportivo|deportiva|deportivos|municipal|municipales|polideportivo|instalacion|instalaciones|complejo|club|piscina|piscinas|gimnasio|de|del|la|el|los|las|y)$/;

function normalizar(nombre: string): string[] {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // marcas diacriticas combinantes
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !RELLENO.test(t));
}

/**
 * Coeficiente de Dice sobre los tokens distintivos del nombre. Se eligió
 * frente a una distancia de edición porque el problema real aquí no son las
 * erratas sino el orden y las palabras de más: «Casa de Campo» contra
 * «Polideportivo Municipal Casa de Campo».
 */
export function parecidoNombre(a: string, b: string): number {
  const ta = new Set(normalizar(a));
  const tb = new Set(normalizar(b));
  if (ta.size === 0 || tb.size === 0) return 0;

  let comunes = 0;
  for (const t of ta) if (tb.has(t)) comunes++;
  return (2 * comunes) / (ta.size + tb.size);
}

/**
 * Radio de búsqueda del candidato municipal.
 *
 * No puede ser pequeño: la coordenada del censo es la PUERTA y la de OSM el
 * centroide del polígono, así que en un polideportivo grande se separan
 * tranquilamente 150 m sin que sean sitios distintos.
 */
const RADIO_CANDIDATO_M = 300;
/** Con el nombre parecido basta un empujón; sin nombre, hay que estar encima. */
const PARECIDO_MINIMO = 0.5;
const DISTANCIA_SIN_NOMBRE_M = 80;

export function buscarFicha(
  instalacion: Instalacion,
): { centro: CentroMunicipal; censo: string } | null {
  let mejor: { centro: CentroMunicipal; censo: string; puntos: number } | null = null;

  for (const censo of CENSOS) {
    for (const centro of censo.centros) {
      const d = distanciaHaversineM(instalacion, centro);
      if (d > RADIO_CANDIDATO_M) continue;

      const parecido = instalacion.nombre
        ? parecidoNombre(instalacion.nombre, centro.nombre)
        : 0;

      // Dos vías: el nombre encaja, o está tan cerca que no puede ser otro.
      const encaja = parecido >= PARECIDO_MINIMO || d <= DISTANCIA_SIN_NOMBRE_M;
      if (!encaja) continue;

      // A igualdad de nombre gana el más cercano; el nombre pesa más que la
      // distancia porque dos polideportivos contiguos existen y dos con el
      // mismo nombre a 300 m, no.
      const puntos = parecido * 1000 - d;
      if (mejor === null || puntos > mejor.puntos) {
        mejor = { centro, censo: censo.id, puntos };
      }
    }
  }

  return mejor ? { centro: mejor.centro, censo: mejor.censo } : null;
}

/**
 * Funde la ficha municipal sobre la instalación de OSM.
 *
 * Quién gana cada campo: el censo municipal, siempre. Lo publica quien
 * gestiona la instalación; OSM lo edita cualquiera. La excepción son los
 * vasos, donde se conserva lo de OSM si el censo no dice nada —hay 368
 * piscinas en España con `length` puesto y no hay motivo para tirarlo.
 */
export function enriquecer(instalacion: Instalacion, leidoEn: string): Instalacion {
  const hallazgo = buscarFicha(instalacion);
  if (hallazgo === null) return instalacion;

  const { centro, censo } = hallazgo;
  const ficha = parsearEquipamiento(centro.equipamiento);

  /**
   * Los vasos SOLO viajan a una piscina.
   *
   * Un polideportivo tiene pista, piscina y gimnasio bajo el mismo nombre y la
   * misma coordenada, así que el cruce acierta para los tres. Pero el
   * equipamiento describe TODO el centro: sin este filtro, la pista de
   * atletismo del CDM Orcasitas salía anunciando «50 m de vaso, al aire libre».
   * Se vio en pantalla. El horario, la web y el precio sí son del centro entero
   * y esos sí se heredan.
   */
  const vasos: Vaso[] =
    instalacion.tipo !== "piscina"
      ? instalacion.vasos
      : ficha.vasos.length > 0
        ? ficha.vasos
        : instalacion.vasos;

  return {
    ...instalacion,
    nombre: instalacion.nombre ?? centro.nombre,
    acceso: ficha.acceso !== "desconocido" ? ficha.acceso : instalacion.acceso,
    web: centro.web ?? instalacion.web,
    telefono: centro.telefono ?? instalacion.telefono,
    horario: centro.horario ?? instalacion.horario,
    vasos,
    fuentes: [
      ...instalacion.fuentes,
      { origen: "municipal", ref: `${censo}:${centro.pk}`, leidoEn },
    ],
  };
}

/**
 * Enriquece todas y FUNDE las que resultan ser el mismo centro: dos del mismo
 * tipo casadas con la misma ficha del censo. Pasa porque Overpass devuelve el
 * polideportivo con natación Y la piscina que OSM mapea dentro, sin nombre: la
 * piscina toma el nombre del censo y salían dos tarjetas iguales («CDM
 * Moscardó» dos veces, visto en pantalla el 26-oct-2026). Queda la más útil
 * (`ordenarParaElAtleta`: con nombre y vaso primero) y, a igualdad, la más
 * cercana. Las de tipo distinto del mismo centro (su pista y su piscina) siguen
 * siendo tarjetas distintas.
 */
export function enriquecerTodas(
  instalaciones: Instalacion[],
  leidoEn = new Date().toISOString(),
): Instalacion[] {
  const enriquecidas = ordenarParaElAtleta(instalaciones.map((i) => enriquecer(i, leidoEn)));
  const vistas = new Set<string>();
  return enriquecidas.filter((i) => {
    const ficha = i.fuentes.find((f) => f.origen === "municipal")?.ref;
    if (!ficha) return true;
    const clave = `${i.tipo}|${ficha}`;
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
}

/**
 * LA FILA DE NEXO, en la entrada del pintor personal único (6-dic).
 *
 * El informe personal lo pinta en las dos apps EL MISMO componente,
 * `components/preparacion-carrera/informe-carrera.tsx` (nace en
 * entrenos-online; Nexo lo copia como espejo), y sus datos los arma UNA
 * función, `datosDelInformePersonal(version, contexto)` de
 * `lib/preparacion-carrera/datos-del-informe-personal.ts` (también nace allí
 * y se copia). Esa función parte de una VERSIÓN del entrenador; Nexo no tiene
 * versiones, tiene la FILA `InformeDeCarrera` que dan `leerMiInforme`
 * (`del-atleta.ts`, el atleta con cuenta) y `verLoQueTenemos(...).informe`
 * (`pagina-publica.ts`, el enlace personal de la petición pública). Este
 * fichero, propio de Nexo, hace SOLO ese paso: fila + lo que lee la página →
 * `{ version, contexto }`. El reparto campo a campo en `DatosDelInformePersonal`
 * es de la función compartida; aquí no se repite.
 *
 * Uso (cuando estén copiados el pintor y `datos-del-informe-personal.ts`):
 *   const e = entradaDelPintorDeLaFila(informe, { hoy: hoyEnMadrid(), entrenador, mapas,
 *     atribucionDelTiempo: ATRIBUCION_OPEN_METEO, politicaPrivacidadUrl });
 *   if (!e) → la espera o el rechazo; si no, <InformeCarrera datos={datosDelInformePersonal(e.version, e.contexto)} />
 *
 * EL MAPEO (lo que sale de la fila):
 *   version.entradas.carrera    ← `entradas.carrera` (sin ella, null)
 *   version.entradas.respuestas ← `entradas.respuestas` (las que usó el motor)
 *   version.entradas.entorno    ← `entradas.entorno`
 *   version.entradas.parametros ← `entradas.parametros` (la compartida pone `?? null`)
 *   version.cifras              ← `cifras` (sin ellas o sin `cifras.plan`, null:
 *                                 la página enseña la espera, como `InformeImpreso`)
 *   version.secciones           ← `secciones ?? []`
 *   version.n                   ← `version`
 *   contexto.fecha              ← `fechaDeLaEntrega` (ver «LA FECHA»)
 *   contexto.sinRevisar         ← `sin_revisar === true` (solo llega por el enlace
 *                                 personal: la entrega automática de la petición)
 *   contexto.informeId          ← `id`
 *   contexto.esExterno          ← sin `athlete_id` ni `peticion_id` (la persona sin
 *                                 cuenta que imprime el entrenador; la regla de
 *                                 `destinatarioDe` allí). El atleta y la petición
 *                                 pública NO son externos (allí tampoco), así que
 *                                 en Nexo no debería salir nunca el recuadro.
 * Y lo que pone la página: `hoy` (`hoyEnMadrid()`, para que «faltan N días» sea
 * de hoy), `para` (null por defecto: titular genérico), `entrenador`
 * (`leerNombreDelEntrenador` / `entrenadorDeLaFicha`), `mapas`
 * (`leerMapasDeLaFila`), `atribucionDelTiempo` (`ATRIBUCION_OPEN_METEO`, que es
 * `server-only`: por eso no se importa aquí; se pasa siempre, el pintor solo la
 * enseña si `cifras.clima.origen === "prevision"`) y `politicaPrivacidadUrl`
 * (absoluta, sin ancla; solo cuenta con `esExterno`).
 *
 * LA FECHA. El pintor dice «aprobada el …» y «Lo he revisado y aprobado yo el
 * …» con ella, y la usa (o `hoy` si es null) para pintar en gris los días
 * pasados del calendario. La fila no guarda la aprobación (`aprobada_at` es de
 * la versión, allí); lo más cercano es `entregado_at`: en el motor único el
 * entrenador revisa, aprueba y entrega en el mismo acto. Si falta, la de
 * `generado_at` (la que enseñaba `InformeImpreso`). Sin revisar (lo entregó el
 * sistema), null: no hay aprobación que fechar. El día va en hora de Madrid
 * (un `entregado_at` de las 00:30 en Madrid es del día anterior en UTC).
 * Riesgo: si la base re-entrega en D-7 sin aprobación nueva, `entregado_at`
 * será la de esa entrega.
 *
 * Los tipos de vuelta son estructurales y locales (`VersionDeLaFila`,
 * `ContextoDeLaFila`) mientras `datos-del-informe-personal.ts` no esté copiado
 * aquí; quien lo copie puede cambiarlos por `VersionParaElInforme` y
 * `ContextoDelInforme` (encajan). Puro.
 */
import { hoyEnMadrid } from "@/lib/grupo-social/semana";

import type { PlanoParaPintar } from "./mapa/plano";
import type { CifrasDelInforme, EntradasDelInforme, FotoDeLaCarrera, InformeDeCarrera, SeccionDelInforme } from "./modelo";

/** La forma de `VersionParaElInforme` (`datos-del-informe-personal.ts` de entrenos-online). */
export interface VersionDeLaFila {
  entradas: Partial<Pick<EntradasDelInforme, "respuestas" | "entorno" | "parametros">> & { carrera: FotoDeLaCarrera };
  cifras: CifrasDelInforme;
  secciones: readonly SeccionDelInforme[];
  n: number;
}

/** La forma de `ContextoDelInforme` (`datos-del-informe-personal.ts` de entrenos-online). */
export interface ContextoDeLaFila {
  fecha: string | null;
  hoy: string;
  sinRevisar: boolean;
  para: string | null;
  entrenador: string | null;
  atribucionDelTiempo?: string | null;
  mapas?: readonly PlanoParaPintar[] | null;
  informeId?: string | null;
  esExterno?: boolean;
  politicaPrivacidadUrl?: string | null;
}

/** Lo que la página lee en el servidor y no está en la fila. */
export interface LoQueLeeLaPagina {
  /** AAAA-MM-DD de hoy en Madrid (`hoyEnMadrid()`). */
  hoy: string;
  /** El nombre de su entrenador; null si no lo hay. */
  entrenador: string | null;
  /** A quién se saluda; null (lo de hoy) = el titular genérico. */
  para?: string | null;
  mapas?: readonly PlanoParaPintar[] | null;
  /** `ATRIBUCION_OPEN_METEO`. */
  atribucionDelTiempo?: string | null;
  /** URL absoluta de la política, sin ancla. */
  politicaPrivacidadUrl?: string | null;
}

/** El día en Madrid (AAAA-MM-DD) de un instante de la base; null si no se lee. */
function diaDe(instante: string | null): string | null {
  if (!instante) return null;
  const t = Date.parse(instante);
  return Number.isFinite(t) ? hoyEnMadrid(new Date(t)) : null;
}

/** La fecha que el pintor pone como la de la aprobación (ver «LA FECHA» arriba). */
export function fechaDeLaEntrega(informe: Pick<InformeDeCarrera, "entregado_at" | "generado_at" | "sin_revisar">): string | null {
  if (informe.sin_revisar === true) return null;
  return diaDe(informe.entregado_at) ?? diaDe(informe.generado_at);
}

/**
 * La versión y el contexto del pintor desde la fila; null si la fila no tiene
 * qué pintar (sin la foto de la carrera, sin cifras o sin plan).
 */
export function entradaDelPintorDeLaFila(
  informe: InformeDeCarrera,
  pagina: LoQueLeeLaPagina,
): { version: VersionDeLaFila; contexto: ContextoDeLaFila } | null {
  const { carrera, respuestas, entorno, parametros } = informe.entradas ?? {};
  const cifras = informe.cifras;
  if (!carrera || !cifras?.plan) return null;
  return {
    version: {
      entradas: { carrera, respuestas, entorno, parametros },
      cifras,
      secciones: informe.secciones ?? [],
      n: informe.version,
    },
    contexto: {
      fecha: fechaDeLaEntrega(informe),
      hoy: pagina.hoy,
      sinRevisar: informe.sin_revisar === true,
      para: pagina.para ?? null,
      entrenador: pagina.entrenador,
      atribucionDelTiempo: pagina.atribucionDelTiempo ?? null,
      mapas: pagina.mapas ?? null,
      informeId: informe.id,
      esExterno: !informe.athlete_id && !informe.peticion_id,
      politicaPrivacidadUrl: pagina.politicaPrivacidadUrl ?? null,
    },
  };
}

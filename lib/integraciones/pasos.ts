/**
 * El asistente de «Integraciones»: qué pasos le tocan al atleta para conectar
 * intervals.icu (el puente entre su reloj y la app, en los dos sentidos),
 * cuáles ya ha hecho y en qué estado está. PURO (sin red, sin BD, sin navegador) para poder testear los bordes.
 *
 * Lo llaman `app/(app)/integraciones/page.tsx` (el asistente) y la página de
 * inicio (`app/(app)/page.tsx`, el aviso «conecta tu reloj» cuando no tiene
 * nada), y `app/(app)/ajustes/(inicio)/page.tsx` para el resumen de la fila.
 *
 * DOS CAMINOS PARA INTERVALS.ICU, el mismo que ya decidía la tarjeta de ajustes:
 *  - Sin alta de OAuth (hoy: no hay `INTERVALS_ICU_CLIENT_ID`), cuatro pasos
 *    que el atleta hace DENTRO de intervals.icu: crear la cuenta, enlazar el
 *    reloj, activar el envío de entrenos al reloj y añadir a su entrenador. El entrenador publica con SU clave y le empareja
 *    por nombre o correo (entrenos-online, `lib/intervals/roster*.ts`).
 *  - Con alta de OAuth, el botón «Conectar intervals.icu» sustituye a la cuenta
 *    y al entrenador; enlazar el reloj y activar el envío siguen haciendo falta.
 *
 * «HECHO» TIENE DOS ORÍGENES, y se distinguen a propósito:
 *  - `detectado`: lo sabemos nosotros (el permiso de OAuth, el entrenador ya
 *    tiene su id en la ficha, la última comprobación vio un reloj).
 *  - `marcado`: lo dice el atleta con «Ya lo he hecho». Es lo único que hay
 *    para lo que pasa dentro de intervals.icu sin permiso de lectura. No es
 *    un estado conectado: el servicio sigue «pendiente» hasta que se detecte.
 *
 * EL ENVÍO AL RELOJ ES UN PASO PROPIO (24-oct). Un atleta enlazó Garmin en
 * intervals.icu solo para traer actividades (`garmin_health`) y no marcó
 * «Upload planned workouts» (`garmin_training`): «Mandar a mi reloj» publicaba
 * en su calendario y al Garmin no llegaba nada. Por eso:
 *  - «Enlaza tu reloj» queda detectado con CUALQUIER enlace de reloj, y
 *    «Activa el envío de entrenos» solo cuando el reloj RECIBE el plan.
 *  - Una foto de plataformas que dice que su reloj no recibe (`reloj`
 *    «garmin-sin-entrenos» o «sin-reloj») le quita valor a su «Ya lo he
 *    activado»: lo comprobado manda sobre lo marcado. El asistente vuelve a
 *    comprobar al pulsarlo (`lib/intervals-icu/reloj-del-atleta-actions.ts`).
 *  - Garmin y Suunto: la casilla se llama «Upload planned workouts» (foro de
 *    intervals.icu, hilos 1521 y 9560, del autor). COROS y Wahoo: el autor dice
 *    «la casilla de subir entrenos de su apartado» sin dar el texto exacto, y
 *    así se le dice al atleta.
 */


import {
  ICU_CONNECTIONS_URL,
  ICU_SIGNUP_URL,
  type RelojDelAtleta,
} from "@/lib/intervals-icu/platforms";

/** Su página «Athletes», donde está el botón «Add Coach» (foro de intervals.icu). */
export const ICU_ATHLETES_URL = "https://intervals.icu/athletes";

/**
 * El nombre del entrenador TAL COMO SALE en el buscador de «Add Coach» de
 * intervals.icu (lo dio el dueño, 25-oct). Es uno solo porque hoy la app tiene
 * un entrenador; el día que haya más, saldrá de la ficha del suyo.
 */
export const NOMBRE_DEL_ENTRENADOR_EN_ICU = "MiguelBenito Castellanos";

export type Servicio = "intervals";

export type PasoId =
  | "icu-cuenta"
  | "icu-reloj"
  | "icu-subir"
  | "icu-entrenador"
  | "icu-conectar";

export type EstadoServicio = "conectado" | "pendiente" | "no";

export interface EntradaIntegraciones {
  icu: {
    /** El entrenador ya tiene su id en la ficha (`athletes.intervals_icu_athlete_id`). */
    configured: boolean;
    /** Nos dio permiso por OAuth. */
    hasToken: boolean;
    /**
     * Lo que vio la última comprobación de sus plataformas
     * (`relojDelAtleta`); `null` = nunca se ha comprobado.
     */
    reloj: RelojDelAtleta | null;
  };
  /** ¿Hay alta de OAuth en intervals.icu? */
  oauthIcu: boolean;
  /** Pasos que el atleta ha marcado con «Ya lo he hecho» o «Ahora no». */
  marcados: ReadonlySet<PasoId>;
}

export interface Paso {
  id: PasoId;
  servicio: Servicio;
  titulo: string;
  /** Una frase: qué va a ver al otro lado y qué tiene que pulsar allí. */
  frase: string;
  /** El botón grande que le lleva. */
  boton: { etiqueta: string; href: string; externo: boolean };
  detectado: boolean;
  marcado: boolean;
  hecho: boolean;
  /** Etiqueta del botón secundario: «Ya lo he hecho» o «Ahora no». */
  secundario: string;
}

export function pasosDeIntegraciones(e: EntradaIntegraciones): Paso[] {
  const enlazado = e.icu.configured || e.icu.hasToken;
  const reloj = e.icu.reloj;
  /** Lo comprobado dice que su reloj NO recibe entrenos: su «ya lo he activado» no vale. */
  const subirRefutado = reloj !== null && reloj !== "recibe";
  const paso = (
    p: Omit<Paso, "marcado" | "hecho">,
  ): Paso => {
    const marcado = e.marcados.has(p.id) && !(p.id === "icu-subir" && subirRefutado);
    return { ...p, marcado, hecho: p.detectado || marcado };
  };

  // Enlazar el reloj y activar el envío: hacen falta con OAuth y sin él (el
  // permiso de OAuth no marca ninguna casilla de intervals.icu por el atleta).
  const alReloj: Paso[] = [
    paso({
      id: "icu-reloj",
      servicio: "intervals",
      titulo: "Enlaza tu reloj",
      frase:
        "Se abrirán los ajustes de intervals.icu. Busca el apartado de tu marca (Garmin, COROS, Wahoo o Suunto) y conéctala con tu cuenta.",
      boton: { etiqueta: "Enlazar mi reloj", href: ICU_CONNECTIONS_URL, externo: true },
      detectado: reloj === "recibe" || reloj === "garmin-sin-entrenos",
      secundario: "Ya lo he hecho",
    }),
    paso({
      id: "icu-subir",
      servicio: "intervals",
      titulo: "Activa el envío de entrenos al reloj",
      frase:
        reloj === "garmin-sin-entrenos"
          ? "Tu Garmin solo está enlazado para traer actividades, así que los entrenos no te llegan. En los ajustes de intervals.icu, apartado Garmin, marca «Upload planned workouts» y acepta el permiso de Garmin."
          : "En los mismos ajustes, apartado Garmin, marca «Upload planned workouts» y acepta el permiso de Garmin. Con COROS, Wahoo o Suunto, marca la casilla de subir entrenos de su apartado.",
      boton: { etiqueta: "Activar el envío", href: ICU_CONNECTIONS_URL, externo: true },
      detectado: reloj === "recibe",
      secundario: "Ya lo he activado",
    }),
  ];

  const icu: Paso[] = e.oauthIcu
    ? [
        paso({
          id: "icu-conectar",
          servicio: "intervals",
          titulo: "Conecta intervals.icu",
          frase:
            "Se abrirá intervals.icu: entra con tu cuenta (o créala) y acepta el permiso. Volverás aquí sin hacer nada más.",
          boton: {
            etiqueta: "Conectar intervals.icu",
            href: "/api/intervals-icu/authorize",
            externo: false,
          },
          detectado: e.icu.hasToken,
          secundario: "Ahora no",
        }),
        ...alReloj,
      ]
    : [
        paso({
          id: "icu-cuenta",
          servicio: "intervals",
          titulo: "Crea tu cuenta en intervals.icu",
          frase:
            "Se abrirá intervals.icu. Regístrate gratis y vuelve a esta app.",
          boton: { etiqueta: "Crear mi cuenta", href: ICU_SIGNUP_URL, externo: true },
          detectado: enlazado,
          secundario: "Ya la tengo",
        }),
        ...alReloj,
        paso({
          id: "icu-entrenador",
          servicio: "intervals",
          titulo: "Añade a tu entrenador",
          frase:
            `Se abrirá la página «Athletes». Pulsa «Add Coach», busca «${NOMBRE_DEL_ENTRENADOR_EN_ICU}» y envíale la solicitud.`,
          boton: { etiqueta: "Añadir a mi entrenador", href: ICU_ATHLETES_URL, externo: true },
          detectado: e.icu.configured,
          secundario: "Ya lo he hecho",
        }),
      ];

  return icu;
}

/** Índice del primer paso sin hacer; `pasos.length` = todo hecho. */
export function indicePasoActual(pasos: readonly Paso[]): number {
  const i = pasos.findIndex((p) => !p.hecho);
  return i === -1 ? pasos.length : i;
}

/**
 * El estado de cada servicio, el que se pinta en su fila. Lo marcado a mano
 * nunca es «conectado»: como mucho «pendiente» (lo ha hecho él, falta que su
 * entrenador le empareje o que lo comprobemos).
 */
export function estadoDeServicios(
  e: EntradaIntegraciones,
): Record<Servicio, EstadoServicio> {
  const enlazado = e.icu.configured || e.icu.hasToken;
  const algoMarcado = (["icu-cuenta", "icu-reloj", "icu-subir", "icu-entrenador"] as const).some(
    (id) => e.marcados.has(id),
  );
  const intervals: EstadoServicio = enlazado ? "conectado" : algoMarcado ? "pendiente" : "no";

  return { intervals };
}

/**
 * El paso del asistente que enseña a enlazar el reloj: a él lleva «Cómo
 * grabarlo» de una sesión marcada sin datos (`components/agenda/sin-datos-del-reloj.tsx`).
 */
export const HREF_GRABAR_CON_EL_RELOJ = "/integraciones?paso=icu-reloj";

/** ¿Es un paso del asistente? (el `?paso=` de la URL). */
export function esPasoId(v: unknown): v is PasoId {
  return v === "icu-cuenta" || v === "icu-reloj" || v === "icu-subir" || v === "icu-entrenador" || v === "icu-conectar";
}

/** Para el aviso del inicio: no tiene intervals.icu conectado (ni permiso ni id en su ficha). */
export function sinNingunaConexion(e: Omit<EntradaIntegraciones, "marcados" | "oauthIcu">): boolean {
  return !e.icu.configured && !e.icu.hasToken;
}

export const ETIQUETA_ESTADO: Record<EstadoServicio, string> = {
  conectado: "Conectado",
  pendiente: "Pendiente",
  no: "Sin conectar",
};

/** Lo que se guarda en el navegador (solo es comodidad: la verdad es lo detectado). */
export function parsearMarcados(raw: string | null): Set<PasoId> {
  const validos = new Set<PasoId>([
    "icu-cuenta",
    "icu-reloj",
    "icu-subir",
    "icu-entrenador",
    "icu-conectar",
  ]);
  if (!raw) return new Set();
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return new Set();
    return new Set(v.filter((x): x is PasoId => validos.has(x as PasoId)));
  } catch {
    return new Set();
  }
}

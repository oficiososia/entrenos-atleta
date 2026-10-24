/**
 * El asistente de «Integraciones»: qué pasos le tocan al atleta para conectar
 * intervals.icu (el puente entre su reloj y la app, en los dos sentidos),
 * cuáles ya ha hecho y en qué estado está. PURO (sin red, sin BD, sin navegador) para poder testear los bordes.
 *
 * Lo llaman `app/(app)/integraciones/page.tsx` (el asistente) y la página de
 * inicio (`app/(app)/page.tsx`, el aviso «conecta tu reloj» cuando no tiene
 * nada), y `app/(app)/ajustes/page.tsx` para el resumen de la fila.
 *
 * DOS CAMINOS PARA INTERVALS.ICU, el mismo que ya decidía la tarjeta de ajustes:
 *  - Sin alta de OAuth (hoy: no hay `INTERVALS_ICU_CLIENT_ID`), tres pasos que
 *    el atleta hace DENTRO de intervals.icu: crear la cuenta, enlazar el reloj
 *    y añadir a su entrenador. El entrenador publica con SU clave y le empareja
 *    por nombre o correo (entrenos-online, `lib/intervals/roster*.ts`).
 *  - Con alta de OAuth, un único paso: el botón «Conectar intervals.icu».
 *
 * «HECHO» TIENE DOS ORÍGENES, y se distinguen a propósito:
 *  - `detectado`: lo sabemos nosotros (el permiso de OAuth, el entrenador ya
 *    tiene su id en la ficha, la última comprobación vio un reloj).
 *  - `marcado`: lo dice el atleta con «Ya lo he hecho». Es lo único que hay
 *    para lo que pasa dentro de intervals.icu sin permiso de lectura. No es
 *    un estado conectado: el servicio sigue «pendiente» hasta que se detecte.
 */


import {
  ICU_CONNECTIONS_URL,
  ICU_SIGNUP_URL,
} from "@/lib/intervals-icu/platforms";

/** Su página «Athletes», donde está el botón «Add Coach» (foro de intervals.icu). */
export const ICU_ATHLETES_URL = "https://intervals.icu/athletes";

export type Servicio = "intervals";

export type PasoId =
  | "icu-cuenta"
  | "icu-reloj"
  | "icu-entrenador"
  | "icu-conectar";

export type EstadoServicio = "conectado" | "pendiente" | "no";

export interface EntradaIntegraciones {
  icu: {
    /** El entrenador ya tiene su id en la ficha (`athletes.intervals_icu_athlete_id`). */
    configured: boolean;
    /** Nos dio permiso por OAuth. */
    hasToken: boolean;
    /** La última comprobación vio un reloj que recibe el plan. */
    llegaAlDispositivo: boolean;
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
  const paso = (
    p: Omit<Paso, "marcado" | "hecho">,
  ): Paso => {
    const marcado = e.marcados.has(p.id);
    return { ...p, marcado, hecho: p.detectado || marcado };
  };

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
        paso({
          id: "icu-reloj",
          servicio: "intervals",
          titulo: "Enlaza tu reloj",
          frase:
            "Se abrirán los ajustes de intervals.icu. Conecta tu Garmin, COROS, Wahoo o Suunto y marca «Upload planned workouts».",
          boton: { etiqueta: "Enlazar mi reloj", href: ICU_CONNECTIONS_URL, externo: true },
          detectado: e.icu.llegaAlDispositivo,
          secundario: "Ya lo he hecho",
        }),
        paso({
          id: "icu-entrenador",
          servicio: "intervals",
          titulo: "Añade a tu entrenador",
          frase:
            "Se abrirá la página «Athletes». Pulsa «Add Coach», busca a tu entrenador por su nombre y envíale la solicitud.",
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
  const algoMarcado = (["icu-cuenta", "icu-reloj", "icu-entrenador"] as const).some(
    (id) => e.marcados.has(id),
  );
  const intervals: EstadoServicio = enlazado ? "conectado" : algoMarcado ? "pendiente" : "no";

  return { intervals };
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

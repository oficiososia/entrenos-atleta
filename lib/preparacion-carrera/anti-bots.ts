/**
 * LA BARRERA CONTRA BOTS del formulario público (CHECKLIST F-01, F-02;
 * entrenos-online/docs/specs/preparar-carrera/SEGURIDAD-FORMULARIO.md S-02 y D1):
 *   · el CAMPO TRAMPA (`sitio_web`, invisible para personas: un bot lo rellena);
 *   · la HORA DE APERTURA FIRMADA: el servidor pinta `t.HMAC(t, carrera)` al
 *     servir la página y aquí se comprueba la firma, un mínimo de 4 s de
 *     relleno y que no tenga más de 2 h. Antes la hora viajaba en claro y un
 *     bot la ponía a su gusto (y la server action se llama sin cargar la página);
 *   · el PROVEEDOR: Vercel BotID Basic (gratis, sin widget; decisión D1 del
 *     dueño), detrás de `ComprobadorDeBots`. En Vercel se usa solo; fuera
 *     (local, tests) no hay proveedor. El cliente lo carga
 *     `components/preparacion-carrera/proteccion-bots.tsx` en `app/preparar/`.
 * Lo que no para un bot, lo paran los topes de la base (en cascada, S-01).
 *
 * Servidor. Lo llama `pedir-publico.ts` (la acción de `app/preparar/`) y la
 * página `app/preparar/[carrera]/page.tsx` (la hora).
 */
import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { checkBotId } from "botid/server";

import { CAMPO_TIEMPO, CAMPO_TRAMPA } from "./formulario";

/** Segundos mínimos entre que se pinta el formulario y se envía (F-02). */
export const SEGUNDOS_MINIMOS_DE_RELLENO = 4;
/** Horas que vale la hora firmada: más, y la persona recarga la página. */
export const HORAS_MAXIMAS_DEL_FORMULARIO = 2;
/** Lo que se tolera de reloj adelantado entre instancias. */
const DESFASE_MAXIMO_MS = 60_000;

/** `caducado` no es un bot: es una persona con la página abierta demasiado rato (se le pide recargar). */
export type MotivoDeBot = "campo_trampa" | "demasiado_rapido" | "hora_falsa" | "caducado";

export interface ComprobadorDeBots {
  nombre: "ninguno" | "turnstile" | "botid";
  /** `fallo`: el proveedor no respondió; no es un veredicto (no se finge un envío). */
  comprobar(entrada: { ficha: string | null; ipHuella: string }): Promise<{ ok: boolean; fallo?: true }>;
}

/** Sin proveedor (local y tests): deja pasar. */
export const comprobadorSinProveedor: ComprobadorDeBots = {
  nombre: "ninguno",
  async comprobar() {
    return { ok: true };
  },
};

type VeredictoDeBotId = { isBot: boolean };

/** Vercel BotID Basic. `comprobar` = `checkBotId` (inyectable en los tests). */
export function comprobadorBotId(comprobar: () => Promise<VeredictoDeBotId> = checkBotId): ComprobadorDeBots {
  return {
    nombre: "botid",
    async comprobar() {
      try {
        const v = await comprobar();
        return { ok: !v.isBot };
      } catch (e) {
        console.error("[preparacion.botid]", e instanceof Error ? e.message : "error");
        return { ok: false, fallo: true };
      }
    },
  };
}

/**
 * El de este servidor: BotID en Vercel (`VERCEL=1`) o si se pide con
 * `PREPARAR_CARRERA_ANTIBOTS=botid`; ninguno fuera de Vercel (BotID solo
 * funciona allí) o con `PREPARAR_CARRERA_ANTIBOTS=ninguno`.
 */
export function comprobadorDelEntorno(env: Record<string, string | undefined> = process.env): ComprobadorDeBots {
  const pedido = env.PREPARAR_CARRERA_ANTIBOTS?.trim();
  if (pedido === "ninguno") return comprobadorSinProveedor;
  if (pedido === "botid" || env.VERCEL === "1") return comprobadorBotId();
  return comprobadorSinProveedor;
}

const firma = (secreto: string, clave: string, t: number) =>
  createHmac("sha256", createHmac("sha256", secreto).update("preparar-carrera:abierto").digest()).update(`${clave}:${t}`).digest("hex");

/** La hora de apertura FIRMADA que viaja oculta en el formulario (`<ms>.<hmac>`), para ESA carrera. */
export function horaFirmada(secreto: string, clave: string, ahoraMs: number = Date.now()): string {
  const t = Math.trunc(ahoraMs);
  return `${t}.${firma(secreto, clave, t)}`;
}

/** Lo que se mira antes de nada: el campo trampa vacío y la hora firmada, humana y vigente. */
export function pareceUnBot(f: { get(n: string): FormDataEntryValue | null }, ahoraMs: number, secreto: string, clave: string): MotivoDeBot | null {
  const trampa = f.get(CAMPO_TRAMPA);
  if (trampa !== null && String(trampa).trim() !== "") return "campo_trampa";

  const m = /^(\d{13})\.([0-9a-f]{64})$/.exec(String(f.get(CAMPO_TIEMPO) ?? ""));
  if (!m) return "hora_falsa";
  const t = Number(m[1]);
  const esperada = Buffer.from(firma(secreto, clave, t), "hex");
  if (!timingSafeEqual(esperada, Buffer.from(m[2]!, "hex"))) return "hora_falsa";
  if (t > ahoraMs + DESFASE_MAXIMO_MS) return "hora_falsa";
  if (ahoraMs - t < SEGUNDOS_MINIMOS_DE_RELLENO * 1000) return "demasiado_rapido";
  if (ahoraMs - t > HORAS_MAXIMAS_DEL_FORMULARIO * 3600_000) return "caducado";
  return null;
}

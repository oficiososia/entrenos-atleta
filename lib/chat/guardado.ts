/**
 * LO QUE UNA CONVERSACIÓN RECUERDA DURANTE LA VISITA: el borrador (lo escrito
 * y sin enviar) y los envíos que fallaron, para que sigan ahí, con su
 * «Reintentar», al salir de la conversación y volver.
 *
 * Vive en `sessionStorage`: es de esta pestaña y se va con ella. No sale del
 * móvil (ni al servidor, ni a un registro, ni a una dirección) y no se guarda
 * nada más que texto: una foto o un audio que no salieron se recuerdan solo en
 * memoria (`components/chat/use-envios.ts`), mientras no se recargue la página.
 *
 * Aquí, lo puro: qué se escribe y cómo se lee sin fiarse de lo leído.
 */

import type { Envio } from "./envios";

/** Por conversación y por persona: `coach:<atleta>`, `grupo:<grupo>:<atleta>`. */
export function claveDeGuardado(conversacion: string): string {
  return `nexo:chat:v1:${conversacion}`;
}

/** Más de esto no es un borrador, es otra cosa: no se guarda entero. */
export const MAX_TEXTO_GUARDADO = 4000;
export const MAX_FALLIDOS_GUARDADOS = 20;

export interface FallidoGuardado {
  clave: string;
  texto: string;
  creadoEn: string;
  error: string | null;
  intentos: number;
}

export interface Guardado {
  borrador: string;
  fallidos: FallidoGuardado[];
}

export const NADA_GUARDADO: Guardado = { borrador: "", fallidos: [] };

/** Lo que se escribe, o `null` si no hay nada que recordar (y se borra la entrada). */
export function serializar(g: Guardado): string | null {
  const borrador = g.borrador.slice(0, MAX_TEXTO_GUARDADO);
  const fallidos = g.fallidos.slice(-MAX_FALLIDOS_GUARDADOS);
  if (borrador === "" && fallidos.length === 0) return null;
  return JSON.stringify({ borrador, fallidos });
}

/** Lo leído, ya comprobado campo a campo. Lo que no cuadra se descarta; nunca lanza. */
export function revivir(crudo: string | null | undefined): Guardado {
  if (!crudo) return NADA_GUARDADO;
  let dato: unknown;
  try {
    dato = JSON.parse(crudo);
  } catch {
    return NADA_GUARDADO;
  }
  if (!dato || typeof dato !== "object") return NADA_GUARDADO;
  const { borrador, fallidos } = dato as { borrador?: unknown; fallidos?: unknown };
  const vistas = new Set<string>();
  const buenos: FallidoGuardado[] = [];
  for (const f of Array.isArray(fallidos) ? fallidos : []) {
    if (!f || typeof f !== "object") continue;
    const { clave, texto, creadoEn, error, intentos } = f as Record<string, unknown>;
    if (typeof clave !== "string" || clave === "" || vistas.has(clave)) continue;
    if (typeof texto !== "string" || texto.trim() === "" || texto.length > MAX_TEXTO_GUARDADO) continue;
    if (typeof creadoEn !== "string" || Number.isNaN(Date.parse(creadoEn))) continue;
    vistas.add(clave);
    buenos.push({
      clave,
      texto,
      creadoEn,
      error: typeof error === "string" ? error.slice(0, 200) : null,
      intentos: typeof intentos === "number" && Number.isFinite(intentos) && intentos >= 1 ? Math.floor(intentos) : 1,
    });
  }
  return {
    borrador: typeof borrador === "string" ? borrador.slice(0, MAX_TEXTO_GUARDADO) : "",
    fallidos: buenos.slice(-MAX_FALLIDOS_GUARDADOS),
  };
}

/**
 * De la bandeja, los que se pueden escribir: los que FALLARON y son solo
 * texto (`textoDe` devuelve `null` si llevan foto, audio o una cita). Uno que
 * aún se está enviando no se escribe: no se sabe cómo acabó.
 */
export function fallidosDe<C>(envios: readonly Envio<C>[], textoDe: (contenido: C) => string | null): FallidoGuardado[] {
  const fallidos: FallidoGuardado[] = [];
  for (const e of envios) {
    if (e.estado !== "fallo") continue;
    const texto = textoDe(e.contenido);
    if (texto === null || texto.trim() === "") continue;
    fallidos.push({ clave: e.clave, texto, creadoEn: e.creadoEn, error: e.error, intentos: e.intentos });
  }
  return fallidos;
}

/** Los guardados, de vuelta en la bandeja como fallidos (nunca se reenvían solos). */
export function enviosDe<C>(fallidos: readonly FallidoGuardado[], deTexto: (texto: string) => C): Envio<C>[] {
  return fallidos.map((f) => ({
    clave: f.clave,
    contenido: deTexto(f.texto),
    estado: "fallo",
    creadoEn: f.creadoEn,
    idServidor: null,
    error: f.error,
    intentos: f.intentos,
  }));
}

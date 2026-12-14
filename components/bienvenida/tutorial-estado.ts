/**
 * El estado del tutorial de bienvenida: si ya lo vio, si está abierto ahora, y
 * en qué rutas puede salir. Lo usan `tutorial.tsx` (montado en el shell de
 * `(app)`), `ver-tutorial.tsx` (la fila «Ver el tutorial» de Ajustes) y los
 * avisos de «Hoy» (`components/hoy/cabecera-de-hoy.tsx`), que nunca salen
 * encima de él ni en la misma visita. Lo puro lo prueba `tutorial-estado.test.ts`.
 *
 * «Ya lo vio» vive en `localStorage` de ESTE dispositivo. Si el navegador no
 * deja leerlo ni escribirlo (modo privado de Safari, almacenamiento
 * bloqueado), se recuerda en memoria: sale una vez por carga y no en cada
 * pantalla.
 */

/**
 * ENCENDIDO el 26-oct-2026, ya como recorrido por todas las pantallas
 * (`recorrido.ts`). Estuvo apagado desde el 25-oct mientras era un borrador de
 * cuatro diapositivas. Apagarlo quita a la vez la salida al entrar, la fila
 * «Ver el tutorial» de Ajustes y la espera de los avisos de «Hoy».
 */
export const TUTORIAL_ACTIVO = true;

/**
 * `:v2` desde el recorrido (26-oct-2026): quien vio el borrador de cuatro
 * diapositivas (`:v1`) también ve este. Subirla es la forma de volver a
 * enseñarlo a todos cuando el recorrido cambie mucho.
 */
export const CLAVE_TUTORIAL_VISTO = "entrenos:tutorial-visto:v2";

/**
 * Rutas en las que el tutorial NO sale aunque no lo haya visto. Hoy solo se
 * monta en `(app)`, que no incluye ninguna de estas; la lista está para que un
 * cambio de layout no lo cuele en el alta, la contraseña o el acceso.
 */
const RUTAS_SIN_TUTORIAL = ["/alta", "/poner-contrasena", "/login", "/auth", "/sin-vincular", "/privacidad", "/terminos", "/aviso-legal"];

export function rutaAdmiteTutorial(pathname: string): boolean {
  return !RUTAS_SIN_TUTORIAL.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Dónde SALE SOLO la primera vez: en «Hoy» y en ninguna otra (QA 9-nov,
 * MAS-10). Quien entra por un enlace profundo (un aviso a un hilo del chat,
 * `/ajustes`, un día del calendario) llega a lo que buscaba; el tutorial
 * espera a su siguiente visita a «Hoy». Desde Ajustes («Ver el tutorial») se
 * abre en cualquier ruta que lo admita.
 */
export function rutaAbreElTutorial(pathname: string): boolean {
  return pathname === "/";
}

/* ─────────────────────────────────────────────────────────  Visto o no */

let vistoEnMemoria = false;

/** Lo que diga el almacenamiento: `true` si lo vio en este dispositivo. */
export function tutorialVisto(almacen: Pick<Storage, "getItem"> | null = almacenLocal()): boolean {
  if (vistoEnMemoria) return true;
  try {
    return almacen?.getItem(CLAVE_TUTORIAL_VISTO) != null;
  } catch {
    return false;
  }
}

export function marcarTutorialVisto(almacen: Pick<Storage, "setItem"> | null = almacenLocal()): void {
  vistoEnMemoria = true;
  try {
    almacen?.setItem(CLAVE_TUTORIAL_VISTO, String(Date.now()));
  } catch {
    /* modo privado: se queda en memoria */
  }
}

/** `localStorage`, o `null` si ni siquiera se deja tocar (algunos navegadores lanzan al leer la propiedad). */
export function almacenLocal(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/* ─────────────────────────────────────────────────  Abierto (en vivo) */

let abierto = false;
/**
 * Si el tutorial ya ha salido en ESTA carga de la app. La hoja de avisos de
 * «Hoy» («Conecta tu reloj»…) no sale en la misma visita que el tutorial, ni
 * después de cerrarlo: espera a la siguiente apertura (QA 14-dic, hallazgo 1:
 * dos interrupciones seguidas antes de ver la sesión). En memoria a propósito:
 * la siguiente apertura es una carga nueva, que empieza en `false`, y para
 * entonces «ya lo vio» está en `localStorage`.
 */
let salioEnEstaCarga = false;
const oyentes = new Set<() => void>();

export function tutorialAbierto(): boolean {
  return abierto;
}

/** ¿Ha salido el tutorial en esta carga (abierto ahora o ya cerrado)? */
export function tutorialSalioEnEstaCarga(): boolean {
  return salioEnEstaCarga;
}

export function abrirTutorial(): void {
  abierto = true;
  salioEnEstaCarga = true;
  oyentes.forEach((f) => f());
}

export function cerrarTutorial(): void {
  abierto = false;
  marcarTutorialVisto();
  oyentes.forEach((f) => f());
}

export function suscribirTutorial(f: () => void): () => void {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

/** Solo para los tests: vuelve al estado de recién cargado. */
export function reiniciarTutorialParaTests(): void {
  abierto = false;
  vistoEnMemoria = false;
  salioEnEstaCarga = false;
  oyentes.clear();
}

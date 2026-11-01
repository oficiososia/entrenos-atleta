/**
 * «USAR MI UBICACIÓN EN ESTE DISPOSITIVO» — lo que toca el navegador: la
 * preferencia (en `localStorage`, por dispositivo, como el propio permiso del
 * navegador), el permiso de geolocalización y la posición. Lo usan el vigía
 * (`vigia-de-la-ubicacion.tsx`), la invitación (`invitacion-al-tiempo.tsx`) y
 * el interruptor de Ajustes (`app/(app)/ajustes/tiempo/`).
 *
 * Dos formas de leer la posición, y la diferencia importa:
 *   · `posicionSiHayPermiso`: SOLO si el permiso ya está concedido
 *     (`navigator.permissions.query`). Nunca dispara el diálogo: es la que usa
 *     el vigía al abrir la app. Sin `permissions.query` para geolocalización
 *     (Safari/iOS puede no tenerlo), devuelve `null`: no se hace nada
 *     automático y se queda la localidad guardada.
 *   · `pedirPosicion`: la que SÍ pregunta. Solo tras un toque del atleta.
 *
 * Sin almacenamiento (modo privado, bloqueado) todo funciona con la localidad
 * guardada: leer da «desactivado» y guardar no falla.
 */
import { aDosDecimales } from "@/lib/meteo/posicion-del-dispositivo";
import type { Punto } from "@/lib/geo";

const CLAVE = "nexo.tiempo.usarMiUbicacion";

/** El vigía la escucha: el interruptor y la invitación la lanzan al cambiar la preferencia. */
export const EVENTO_UBICACION = "nexo:tiempo-ubicacion";

export function leerPreferencia(): boolean {
  try {
    return window.localStorage.getItem(CLAVE) === "1";
  } catch {
    return false;
  }
}

export function guardarPreferencia(activa: boolean): void {
  try {
    if (activa) window.localStorage.setItem(CLAVE, "1");
    else window.localStorage.removeItem(CLAVE);
  } catch {
    /* sin almacenamiento: se queda la localidad guardada */
  }
  window.dispatchEvent(new Event(EVENTO_UBICACION));
}

const OPCIONES: PositionOptions = { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 };

function leerPosicion(): Promise<Punto | null> {
  return new Promise((resolver) => {
    if (!("geolocation" in navigator)) return resolver(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolver(aDosDecimales({ lat: p.coords.latitude, lon: p.coords.longitude })),
      () => resolver(null),
      OPCIONES,
    );
  });
}

/** La posición SIN preguntar: solo con el permiso ya concedido. `null` si no se puede. */
export async function posicionSiHayPermiso(): Promise<Punto | null> {
  try {
    if (!navigator.permissions?.query) return null;
    const estado = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    if (estado.state !== "granted") return null;
  } catch {
    // El navegador no sabe preguntar por este permiso: nada automático.
    return null;
  }
  return leerPosicion();
}

/** La posición PREGUNTANDO si hace falta (solo tras un toque). `null` si se deniega o falla. */
export function pedirPosicion(): Promise<Punto | null> {
  return leerPosicion();
}

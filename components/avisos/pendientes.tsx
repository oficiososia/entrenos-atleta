"use client";

/**
 * pendientes.tsx — LO QUE TE FALTA POR HACER, dicho y recordado. Lo comparten
 * la ventana que sale sola en «Hoy» (`components/hoy/botones-de-hoy.tsx`) y el
 * bloque «Para hacer» de «Avisos»: el mismo texto, la misma acción y el mismo
 * «Ahora no».
 *
 * «Ahora no» lo calla 3 días EN ESTE DISPOSITIVO: en `localStorage` (como
 * siempre) y en una cookie (`lib/avisos/callados.ts`) para que el servidor
 * pinte ya sin él; si el navegador no deja ninguna de las dos, en memoria
 * mientras dure la carga. Callado, ni sale en «Para hacer» ni enciende el
 * punto de la campana: la pantalla y el punto dicen lo mismo. Qué toca y
 * cuándo, en `components/hoy/avisos.ts`.
 */

import { useSyncExternalStore } from "react";
import { Watch } from "lucide-react";

import { almacenLocal } from "@/components/bienvenida/tutorial-estado";
import {
  CLAVE_AVISOS_CERRADOS,
  conCerrado,
  leerCerrados,
  ordenarAvisos,
  type AvisoId,
  type Cerrados,
} from "@/components/hoy/avisos";
import { iconoNexo, type ComponenteIcono } from "@/components/ui/icon";
import { calladosAhora, calladosEnLasCookies, cookieDeCallados, juntarCallados, leerCallados } from "@/lib/avisos/callados";
import { TEXTOS_DEL_RELOJ, textosDelReloj } from "@/lib/intervals-icu/textos-del-reloj";

export interface ContenidoDePendiente {
  icono: ComponenteIcono;
  titulo: string;
  /** El texto de la ventana que sale sola. */
  texto: string;
  /** El de la fila en «Para hacer»: cabe en dos líneas a 390. */
  resumen: string;
  accion: { href: string; texto: string };
}

const CONTENIDO: Record<AvisoId, ContenidoDePendiente> = {
  disponibilidad: {
    icono: iconoNexo("calendario"),
    titulo: "Tu plan no sabe de cuánto dispones",
    texto: "Dinos qué días y cuántas horas puedes entrenar. Sin eso, tu plan se reparte con una cifra inventada.",
    resumen: "Qué días y cuántas horas puedes entrenar.",
    accion: { href: "/ajustes/disponibilidad", texto: "Poner mi disponibilidad" },
  },
  // Sin alta de OAuth, lo que sí funciona (descargar y subir); con ella,
  // «Conecta tu reloj» de siempre. Ver `contenidoDe`.
  reloj: { icono: Watch, ...TEXTOS_DEL_RELOJ.automatico.avisoDeHoy },
};

/** El contenido de un pendiente según el estado del reloj (`lib/intervals-icu/reloj-automatico.ts`). */
export function contenidoDe(id: AvisoId, conectable: boolean): ContenidoDePendiente {
  return id === "reloj" ? { icono: Watch, ...textosDelReloj(conectable).avisoDeHoy } : CONTENIDO[id];
}

/* ── Lo callado, en el dispositivo ──────────────────────────────────────── */

/** Lo que este dispositivo recuerda si no hay ni `localStorage` ni cookies. */
let cerradosEnMemoria: Cerrados = {};

const CAMBIO = "nexo:pendientes-callados";

function enLaCookie(): Cerrados {
  try {
    return leerCallados(calladosEnLasCookies(document.cookie));
  } catch {
    return {};
  }
}

function enElAlmacen(): Cerrados {
  try {
    return leerCerrados(almacenLocal()?.getItem(CLAVE_AVISOS_CERRADOS) ?? null);
  } catch {
    return {};
  }
}

/** Lo callado en este dispositivo: la cookie, `localStorage` y la memoria son la misma lista. */
export function leerCerradosDelDispositivo(): Cerrados {
  return juntarCallados(juntarCallados(enLaCookie(), enElAlmacen()), cerradosEnMemoria);
}

function escribirLaCookie(cerrados: Cerrados) {
  try {
    document.cookie = cookieDeCallados(cerrados, window.location.protocol === "https:");
  } catch {
    /* sin cookies: queda en `localStorage` o en memoria */
  }
}

/** «Ahora no»: calla el pendiente 3 días en este dispositivo. */
export function guardarCerrado(id: AvisoId) {
  const nuevos = conCerrado(leerCerradosDelDispositivo(), id, Date.now());
  cerradosEnMemoria = nuevos;
  try {
    almacenLocal()?.setItem(CLAVE_AVISOS_CERRADOS, JSON.stringify(nuevos));
  } catch {
    /* modo privado: queda en memoria */
  }
  escribirLaCookie(nuevos);
  window.dispatchEvent(new Event(CAMBIO));
}

/**
 * Lo callado antes de que existiera la cookie (o con la cookie borrada) sigue
 * en `localStorage`: se copia a la cookie, y desde la visita siguiente el
 * servidor ya lo sabe.
 */
function ponerLaCookieAlDia() {
  const todo = leerCerradosDelDispositivo();
  if (calladosAhora(todo, Date.now()) !== calladosAhora(enLaCookie(), Date.now())) escribirLaCookie(todo);
}

function suscribir(avisar: () => void): () => void {
  ponerLaCookieAlDia();
  window.addEventListener(CAMBIO, avisar);
  window.addEventListener("storage", avisar);
  window.addEventListener("pageshow", avisar);
  return () => {
    window.removeEventListener(CAMBIO, avisar);
    window.removeEventListener("storage", avisar);
    window.removeEventListener("pageshow", avisar);
  };
}

/** Los callados ahora mismo, como texto estable («reloj», «disponibilidad,reloj», «»). */
function callados(): string {
  return calladosAhora(leerCerradosDelDispositivo(), Date.now());
}

/**
 * Los pendientes que se enseñan AHORA: los que hay menos los callados. El
 * servidor pinta con la cookie que le llegó (`delServidor`, de
 * `calladosDelServidor`) y el navegador sigue con la suya: al despertar no se
 * mueve nada.
 */
export function usePendientesVisibles(pendientes: readonly AvisoId[], delServidor = ""): AvisoId[] {
  const fuera = useSyncExternalStore(suscribir, callados, () => delServidor);
  const quitar = fuera ? fuera.split(",") : [];
  return ordenarAvisos(pendientes).filter((id) => !quitar.includes(id));
}

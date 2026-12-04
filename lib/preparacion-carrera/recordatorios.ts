/**
 * (55) LOS RECORDATORIOS DEL ENLACE PERSONAL, mientras el plan se prepara o
 * espera su hora (la 52 al momento y la 55 con retraso, de entrenos-online;
 * desde el 4-dic también «Estoy preparando…»). El enlace se
 * comparte en una historia de Instagram y la gente lo abre DENTRO de la app,
 * donde la página se pierde al cerrar. Tres ayudas, todas GRATIS y SIN GUARDAR
 * NADA (ni servidor, ni analítica, ni cookies):
 *   · «Recuérdamelo»: un evento de calendario (.ics) a la hora en que estará,
 *     con el enlace dentro, hecho en el navegador (`recordatorioIcs`);
 *   · «Envíatelo por WhatsApp»: `wa.me/?text=` con el enlace, SIN número (elige
 *     ella a quién, normalmente a sí misma);
 *   · el navegador de una app (Instagram, Facebook, TikTok, WhatsApp…): una
 *     línea «Ábrelo en Safari/Chrome…», con lo que se puede hacer en cada
 *     sistema (`navegadorDeApp`, `abrirEnChrome`); la usan también el
 *     FORMULARIO (antes de enviar) y «Guardar en PDF» (`window.print()` no
 *     funciona dentro de esas apps), cada uno con su frase (`lineaDeAbrirFuera`).
 * Puro: lo usan `components/preparacion-carrera/recordatorios-del-plan.tsx` y
 * `pagina-del-enlace-personal.tsx`.
 */

const ZONA = "Europe/Madrid";

/** «14:30», en hora de España (el servicio es solo de España). */
export function horaDeEspana(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: ZONA }).format(new Date(iso));
}

const diaDeEspana = (d: Date) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: ZONA }).format(d);

/** «hacia las 14:30» u, otro día, «el 4 dic hacia las 09:10». */
export function haciaLas(iso: string, ahora: Date = new Date()): string {
  const d = new Date(iso);
  return diaDeEspana(d) === diaDeEspana(ahora) ? `hacia las ${horaDeEspana(iso)}` : `el ${diaDeEspana(d)} hacia las ${horaDeEspana(iso)}`;
}

/** El título del enlace personal mientras espera su hora: «Tu plan estará listo hacia las 14:30». */
export const tituloDeLaEspera = (iso: string, ahora: Date = new Date()) => `Tu plan estará listo ${haciaLas(iso, ahora)}`;

/* ── El calendario (.ics, RFC 5545) ──────────────────────────────────────── */

const fechaIcs = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Texto de un campo .ics: barras, comas, puntos y coma y saltos, escapados. */
const textoIcs = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Pliega una línea a 75 octetos como pide el RFC (CRLF + espacio). */
function plegar(linea: string): string {
  const trozos: string[] = [];
  let resto = linea;
  let ancho = 75;
  while (new TextEncoder().encode(resto).length > ancho) {
    let corte = ancho;
    while (new TextEncoder().encode(resto.slice(0, corte)).length > ancho) corte--;
    trozos.push(resto.slice(0, corte));
    resto = resto.slice(corte);
    ancho = 74;
  }
  trozos.push(resto);
  return trozos.join("\r\n ");
}

/**
 * Un evento de 15 minutos a la hora en que estará el plan, con aviso a esa
 * hora y el ENLACE en la descripción y en `URL`. `uid`, del navegador
 * (`crypto.randomUUID()`): nada que lo ate a la persona.
 */
export function recordatorioIcs(o: { inicio: string; carrera: string | null; enlace: string; uid: string; ahora?: Date }): string {
  const inicio = new Date(o.inicio);
  const fin = new Date(inicio.getTime() + 15 * 60_000);
  const titulo = o.carrera ? `Mi plan para ${o.carrera}` : "Mi plan de carrera";
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nexo//Preparar carrera//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${o.uid}@nexo`,
    `DTSTAMP:${fechaIcs(o.ahora ?? new Date())}`,
    `DTSTART:${fechaIcs(inicio)}`,
    `DTEND:${fechaIcs(fin)}`,
    `SUMMARY:${textoIcs(`${titulo}: ya está listo`)}`,
    `DESCRIPTION:${textoIcs(`Ábrelo aquí: ${o.enlace}`)}`,
    `URL:${o.enlace}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${textoIcs(titulo)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lineas.map(plegar).join("\r\n") + "\r\n";
}

/* ── WhatsApp ────────────────────────────────────────────────────────────── */

/** `https://wa.me/?text=…` SIN número: WhatsApp pregunta a quién (puede ser a sí misma). */
export const enlaceDeWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

/** El mensaje: qué es y el enlace (sin nada más de la persona). */
export const mensajeDeWhatsApp = (carrera: string | null, enlace: string) => `${carrera ? `Mi plan para ${carrera}` : "Mi plan de carrera"}: ${enlace}`;

/* ── El navegador DENTRO de una app ──────────────────────────────────────── */

export type SistemaDelMovil = "ios" | "android" | "otro";

export interface NavegadorDeApp {
  /** La app que lo abrió, para la línea («dentro de Instagram»). */
  app: "Instagram" | "Facebook" | "TikTok" | "Threads" | "LinkedIn" | "Snapchat" | "X" | "WhatsApp";
  sistema: SistemaDelMovil;
}

const APPS: ReadonlyArray<[RegExp, NavegadorDeApp["app"]]> = [
  [/Instagram/i, "Instagram"],
  [/Barcelona|Threads/i, "Threads"],
  [/FBAN|FBAV|FB_IAB|FBIOS|\[FB/i, "Facebook"],
  [/musical_ly|BytedanceWebview|TikTok|trill_/i, "TikTok"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Snapchat/i, "Snapchat"],
  [/Twitter for|TwitterAndroid/i, "X"],
  // WhatsApp suele abrir el navegador del sistema (Safari View Controller, Chrome Custom Tabs: sin marca);
  // cuando usa su propia vista web, la pone en el agente.
  [/WhatsApp/i, "WhatsApp"],
];

/** ¿Es el navegador de una app (Instagram, Facebook, TikTok…)? null si es un navegador de verdad. Por el agente de usuario. */
export function navegadorDeApp(ua: string | null | undefined): NavegadorDeApp | null {
  if (!ua) return null;
  const app = APPS.find(([re]) => re.test(ua))?.[1];
  if (!app) return null;
  const sistema: SistemaDelMovil = /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "otro";
  return { app, sistema };
}

/** Para qué se pide abrirlo fuera: no perder el plan (enlace personal), antes de enviar el formulario, o guardar el PDF. */
export type MotivoDeAbrirFuera = "plan" | "formulario" | "pdf";

/** La línea, según el sistema (Safari en el iPhone, Chrome en Android, «tu navegador» si no se sabe) y el motivo. */
export function lineaDeAbrirFuera(n: NavegadorDeApp, motivo: MotivoDeAbrirFuera = "plan"): string {
  const donde = n.sistema === "ios" ? "Safari" : n.sistema === "android" ? "Chrome" : "tu navegador";
  if (motivo === "formulario") return `Estás dentro de ${n.app}: para no perder tu plan, ábrelo en ${donde}`;
  if (motivo === "pdf") return `Para guardarlo en PDF, ábrelo en ${donde}`;
  return `Ábrelo en ${donde} para no perderlo`;
}

/**
 * Android: un enlace `intent://` que abre ESTA página en Chrome desde el
 * navegador de la app (si no hay Chrome, vuelve a la misma dirección). En el
 * iPhone no hay manera fiable desde dentro de la app: se copia el enlace.
 */
export function abrirEnChrome(url: string): string {
  const u = new URL(url);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}

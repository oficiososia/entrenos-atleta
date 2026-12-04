/**
 * LO QUE DICE UN ENLACE COMPARTIDO del formulario público de «Preparar
 * carrera» (`/preparar/<entrenador>/<carrera>`) al pegarlo en WhatsApp o en
 * una historia de Instagram: el título y la descripción de la vista previa
 * (Open Graph, `app/preparar/[entrenador]/[carrera]/layout.tsx`) y las cifras
 * de las dos imágenes (`components/preparacion-carrera/imagenes-para-compartir.tsx`).
 * Tutea al corredor, como la portada (`portada-publica.tsx`). Puro.
 */
import { fmtFecha } from "../informe";

/** Lo que enseñan la vista previa y las imágenes, ya resuelto (`datos.ts`). */
export interface DatosParaCompartir {
  /** La clave del catálogo («media-sevilla»). */
  clave: string;
  /** El nombre de la carrera, tal cual el catálogo. */
  carrera: string;
  /** `distancia_oficial`: «Media maratón», «Media distancia»… como lo anuncia la organización (lo que enseña la portada); null si no consta. */
  distancia: string | null;
  /** La fecha del catálogo (`YYYY-MM-DD`) o null. */
  fecha: string | null;
  ciudad: string | null;
  /** El nombre del entrenador de la dirección, de la base (el que firma la guía). */
  entrenador: string;
  /** La foto del sitio (la de la portada de la guía) y su crédito; null = el cielo. */
  foto: { src: string; credito: string } | null;
}

/** «Domingo 22 de febrero de 2026»: la fecha de la portada con mayúscula al empezar. */
export function fechaParaCompartir(iso: string | null): string {
  const f = fmtFecha(iso);
  return f.charAt(0).toUpperCase() + f.slice(1);
}

/** «Domingo 22 de febrero de 2026 · Sevilla» (la línea de la portada). */
export function fechaYLugar(d: Pick<DatosParaCompartir, "fecha" | "ciudad">): string {
  return [fechaParaCompartir(d.fecha), d.ciudad].filter(Boolean).join(" · ");
}

/**
 * LA PROMESA del plan, en la voz del entrenador: UN sitio (portada del
 * formulario y página del enlace personal). Nada de la revisión, ni que la hay
 * ni que no (decisión del dueño, 4-dic-2026; VALIDACION-DATOS §14).
 */
export const PROMESA_DEL_PLAN = "te lo preparo con tus datos, para tu carrera";

/** El título, la descripción y el texto alternativo de la vista previa. */
export function textosParaCompartir(d: DatosParaCompartir): { titulo: string; descripcion: string; alt: string } {
  return {
    titulo: `${d.carrera} · Tu plan de carrera con ${d.entrenador}`,
    descripcion: `${fechaYLugar(d)}. Pide tu plan para el día de la carrera: comer y beber, ritmo, avituallamientos y los días previos. Gratis y sin cuenta.`,
    alt: `${d.carrera}, ${fechaYLugar(d)}, con ${d.entrenador}`,
  };
}

/** «Foto: autor, licencia» (lo pide la licencia de la foto; el mismo crédito que la portada). */
export function creditoDeLaFoto(f: { autor: string; licencia: string }): string {
  return `Foto: ${f.autor}, ${f.licencia}`;
}

/**
 * El cuerpo del nombre de la carrera según lo largo que es: que «Media
 * Maratón de Sevilla» y «IRONMAN 70.3 Vilamoura Algarve» quepan en dos o tres
 * líneas sin salirse. `base` es el cuerpo de un nombre corto.
 */
export function cuerpoDelNombre(nombre: string, base: number): number {
  const n = nombre.trim().length;
  if (n <= 16) return base;
  if (n <= 26) return Math.round(base * 0.88);
  if (n <= 40) return Math.round(base * 0.76);
  return Math.round(base * 0.64);
}

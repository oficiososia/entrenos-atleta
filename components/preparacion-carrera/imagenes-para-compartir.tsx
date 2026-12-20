/**
 * LAS DOS IMÁGENES PARA COMPARTIR el formulario público de una carrera
 * (`/preparar/<entrenador>/<carrera>`), dibujadas con `ImageResponse` de
 * `next/og` (Satori: solo flexbox y un subconjunto de CSS, todo en `style`):
 *   · `TarjetaDelEnlace`, 1200 × 630: la vista previa del enlace (Open Graph)
 *     en WhatsApp, Instagram y compañía (`opengraph-image.tsx`).
 *   · `HistoriaDeLaCarrera`, 1080 × 1920: la historia de Instagram que sube el
 *     entrenador (6-dic, el dueño: lleva a la GUÍA gratis, con el sticker a la guía), con una ZONA LIBRE marcada para el sticker del enlace y nada
 *     encima (`historia.png/route.tsx`). Lo de arriba y lo de abajo, fuera de
 *     lo que tapan la barra del perfil y la de responder.
 * La portada de la guía en pequeño: la foto del sitio con el velo Noche y el
 * reflejo de latón (o el cielo si no hay foto), el sello en oro, la fecha en
 * su píldora, el nombre en 900 y el wordmark de Nexo con su geometría exacta
 * (`components/brand/nexo-logo.tsx`). Sin emojis ni textos de relleno.
 */
import { ImageResponse } from "next/og";
import type { CSSProperties } from "react";

import { fotoComoDato } from "@/lib/preparacion-carrera/compartir/foto";
import { FAMILIA, fuentesDeLaImagen } from "@/lib/preparacion-carrera/compartir/fuentes";
import { cuerpoDelNombre, fechaParaCompartir, type DatosParaCompartir } from "@/lib/preparacion-carrera/compartir/textos";
import { conAlfa } from "@/lib/ui/con-alfa";
import { marca } from "@/marcas";

export const TAMANO_DEL_ENLACE = { width: 1200, height: 630 } as const;
export const TAMANO_DE_LA_HISTORIA = { width: 1080, height: 1920 } as const;

/**
 * Los colores salen del KIT DE MARCA (`marcas/`, `marca.colores`): Satori no
 * lee `globals.css` ni sabe de `var()`, así que van los valores. Con Nexo, los
 * de siempre (Noche, Papel, latón).
 */
const K = marca.colores;

export const NOCHE = K.tinta;
export const PAPEL = K.papel;
export const LATON_CLARO = K.acentoVivo.claro;
export const ORO = `linear-gradient(100deg, ${K.acento.claro}, ${K.acentoVivo.claro})`;
export const PAPEL_92 = conAlfa(K.papel, 0.92);
/** Sobre la foto, no sobre un bloque oscuro: una sombra corta lo lee en cualquier cielo (la de la portada). */
export const SOMBRA = `0 1px 14px ${conAlfa(K.tinta, 0.55)}`;

/** El velo de la portada de la guía (`guia-carrera.css`, `.portada-velo`). */
export const VELO =
  `linear-gradient(180deg, ${conAlfa(K.tinta, 0.55)} 0%, ${conAlfa(K.tinta, 0.08)} 28%, ${conAlfa(K.tinta, 0.4)} 55%, ${conAlfa(K.tinta, 0.95)} 82%), linear-gradient(115deg, ${conAlfa(K.cielo.claro[0], 0.35)}, ${conAlfa(K.cielo.claro[0], 0)} 45%)`;
/**
 * Sin foto, el cielo de la portada pública (`portada-publica.module.css`, `.sinFoto`).
 * El `#1c2a3f` del arranque del degradado no es primitiva del kit: queda el de Nexo.
 */
export const CIELO = `radial-gradient(circle at 85% 0%, ${conAlfa(K.acentoVivo.claro, 0.55)}, ${conAlfa(K.acentoVivo.claro, 0)} 60%), linear-gradient(160deg, #1c2a3f 0%, ${K.tinta} 70%)`;

/** El símbolo de Nexo, tono light (sobre Noche): el mismo SVG que `public/icon.svg`, con trazo 9 y corte 15. */
const SIMBOLO =
  "data:image/svg+xml;base64," +
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 9.5 40 45"><defs><mask id="c" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path d="M17 14L47 50" stroke="#000" stroke-width="15" stroke-linecap="round" fill="none"/></mask></defs><g fill="none" stroke-linecap="round"><path d="M17 50V14M47 50V14" stroke="${PAPEL}" stroke-width="9" mask="url(#c)"/><path d="M17 14L47 50" stroke="${K.acento.oscuro}" stroke-width="9"/></g></svg>`,
  ).toString("base64");

/** El wordmark: símbolo + «exo», 700, -0.04em (HANDOFF.md). `cuerpo` = font-size en px. */
export function Wordmark({ cuerpo }: { cuerpo: number }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", color: PAPEL, fontSize: cuerpo, fontWeight: 700, letterSpacing: -0.04 * cuerpo, lineHeight: 1 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori, no el navegador */}
      <img src={SIMBOLO} width={Math.round(cuerpo * 0.63)} height={Math.round(cuerpo * 0.71)} style={{ marginRight: Math.round(cuerpo * 0.03), marginBottom: Math.round(cuerpo * 0.02) }} alt="" />
      <span>exo</span>
    </div>
  );
}

function Calendario({ lado, color }: { lado: number; color: string }) {
  return (
    <svg width={lado} height={lado} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </svg>
  );
}

function Chincheta({ lado, color }: { lado: number; color: string }) {
  return (
    <svg width={lado} height={lado} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

/** La píldora de la fecha y la ciudad, como en la portada de la guía (`.portada-fecha`). */
export function Fecha({ d, cuerpo }: { d: DatosParaCompartir; cuerpo: number }) {
  const icono = Math.round(cuerpo * 0.95);
  return (
    <div
      style={{
        display: "flex",
        alignSelf: "flex-start",
        alignItems: "center",
        gap: Math.round(cuerpo * 0.4),
        padding: `${Math.round(cuerpo * 0.36)}px ${Math.round(cuerpo * 0.7)}px`,
        borderRadius: 999,
        backgroundColor: conAlfa(K.tinta, 0.72),
        color: LATON_CLARO,
        fontSize: cuerpo,
        fontWeight: 600,
        lineHeight: 1.1,
      }}
    >
      <Calendario lado={icono} color={LATON_CLARO} />
      <span>{fechaParaCompartir(d.fecha)}</span>
      {d.ciudad ? (
        <div style={{ display: "flex", alignItems: "center", gap: Math.round(cuerpo * 0.4) }}>
          <span style={{ color: conAlfa(K.acentoVivo.claro, 0.6) }}>·</span>
          <Chincheta lado={icono} color={LATON_CLARO} />
          <span>{d.ciudad}</span>
        </div>
      ) : null}
    </div>
  );
}

function Sello({ cuerpo, texto = "Plan de carrera" }: { cuerpo: number; texto?: string }) {
  return (
    <div
      style={{
        display: "flex",
        padding: `${Math.round(cuerpo * 0.55)}px ${Math.round(cuerpo * 1.1)}px`,
        borderRadius: 999,
        backgroundImage: ORO,
        color: NOCHE,
        fontSize: cuerpo,
        fontWeight: 900,
        letterSpacing: 0.12 * cuerpo,
        textTransform: "uppercase",
        lineHeight: 1,
      }}
    >
      {texto}
    </div>
  );
}

function Distancia({ d, cuerpo }: { d: DatosParaCompartir; cuerpo: number }) {
  return d.distancia ? (
    <div style={{ display: "flex", fontSize: cuerpo, fontWeight: 700, letterSpacing: 0.14 * cuerpo, textTransform: "uppercase", color: PAPEL_92, lineHeight: 1, textShadow: SOMBRA }}>{d.distancia}</div>
  ) : null;
}

/** El fondo: la foto (ya como `data:`) con su velo, o el cielo. */
export function Fondo({ foto, alto, ancho, velo }: { foto: string | null; alto: number; ancho: number; velo: string }) {
  const lleno: CSSProperties = { position: "absolute", top: 0, left: 0, width: ancho, height: alto };
  return foto ? (
    <div style={{ ...lleno, display: "flex" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori, no el navegador */}
      <img src={foto} width={ancho} height={alto} style={{ ...lleno, objectFit: "cover" }} alt="" />
      <div style={{ ...lleno, backgroundImage: velo }} />
    </div>
  ) : (
    <div style={{ ...lleno, backgroundImage: CIELO }} />
  );
}

/** 1200 × 630: la vista previa del enlace. `foto` es la del sitio ya como `data:` (o null: el cielo). */
export function TarjetaDelEnlace({ d, foto }: { d: DatosParaCompartir; foto: string | null }) {
  const { width, height } = TAMANO_DEL_ENLACE;
  const nombre = cuerpoDelNombre(d.carrera, 88);
  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width, height, padding: "48px 64px 44px", backgroundColor: NOCHE, color: PAPEL, fontFamily: FAMILIA }}>
      <Fondo foto={foto} ancho={width} alto={height} velo={VELO} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Sello cuerpo={18} />
        <Distancia d={d} cuerpo={20} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        <Fecha d={d} cuerpo={24} />
        <div style={{ display: "flex", marginTop: 18, maxWidth: 1040, fontSize: nombre, fontWeight: 900, lineHeight: 0.98, letterSpacing: -0.035 * nombre, textWrap: "balance", textShadow: SOMBRA }}>{d.carrera}</div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 18 }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 600, color: PAPEL_92, lineHeight: 1.15, textShadow: SOMBRA }}>con {d.entrenador}</div>
          <Wordmark cuerpo={36} />
        </div>
        {foto && d.foto ? <div style={{ display: "flex", marginTop: 14, fontSize: 14, fontWeight: 600, color: conAlfa(K.papel, 0.62) }}>{d.foto.credito}</div> : null}
      </div>
    </div>
  );
}

/** Alto de la foto en la historia: lo de debajo es Noche (la llamada y la zona del sticker). */
const ALTO_DE_LA_FOTO = 1180;

/**
 * La zona libre para el sticker del enlace: un marco discontinuo en latón,
 * vacío. 840 × 240, centrada; el sticker de Instagram, a su tamaño, cabe con aire.
 */
export const ZONA_DEL_STICKER = { left: 120, top: 1340, width: 840, height: 240 } as const;

/** 1080 × 1920: la historia. Arriba (240 px) y abajo (240 px), solo fondo: los tapa Instagram. */
export function HistoriaDeLaCarrera({ d, foto }: { d: DatosParaCompartir; foto: string | null }) {
  const { width, height } = TAMANO_DE_LA_HISTORIA;
  const nombre = cuerpoDelNombre(d.carrera, 132);
  const veloLargo =
    `linear-gradient(180deg, ${conAlfa(K.tinta, 0.6)} 0%, ${conAlfa(K.tinta, 0.1)} 22%, ${conAlfa(K.tinta, 0.3)} 48%, ${conAlfa(K.tinta, 0.85)} 75%, ${conAlfa(K.tinta, 1)} 100%), linear-gradient(115deg, ${conAlfa(K.cielo.claro[0], 0.35)}, ${conAlfa(K.cielo.claro[0], 0)} 45%)`;
  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width, height, backgroundColor: NOCHE, color: PAPEL, fontFamily: FAMILIA }}>
      {foto ? <Fondo foto={foto} ancho={width} alto={ALTO_DE_LA_FOTO} velo={veloLargo} /> : <Fondo foto={null} ancho={width} alto={height} velo={veloLargo} />}

      <div style={{ position: "absolute", top: 250, left: 80, right: 80, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Sello cuerpo={28} texto="Guía de carrera" />
        <Distancia d={d} cuerpo={30} />
      </div>

      <div style={{ position: "absolute", left: 80, right: 80, bottom: height - 1120, display: "flex", flexDirection: "column" }}>
        <Fecha d={d} cuerpo={34} />
        <div style={{ display: "flex", marginTop: 26, fontSize: nombre, fontWeight: 900, lineHeight: 0.96, letterSpacing: -0.035 * nombre, textWrap: "balance", textShadow: SOMBRA }}>{d.carrera}</div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 46, fontWeight: 600, color: PAPEL_92, lineHeight: 1.15, textShadow: SOMBRA }}>con {d.entrenador}</div>
      </div>

      <div style={{ position: "absolute", top: 1180, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 68, fontWeight: 900, letterSpacing: -0.025 * 68, lineHeight: 1, color: PAPEL }}>Mi guía, gratis</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 32, fontWeight: 600, color: LATON_CLARO, lineHeight: 1 }}>El tiempo, el agua y tu mañana de carrera</div>
      </div>

      <div
        style={{
          position: "absolute",
          ...ZONA_DEL_STICKER,
          display: "flex",
          border: `4px dashed ${conAlfa(K.acentoVivo.claro, 0.75)}`,
          borderRadius: 44,
          backgroundColor: conAlfa(K.papel, 0.04),
        }}
      />

      <div style={{ position: "absolute", top: 1620, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Wordmark cuerpo={44} />
        {foto && d.foto ? <div style={{ display: "flex", marginTop: 18, fontSize: 18, fontWeight: 600, color: conAlfa(K.papel, 0.55) }}>{d.foto.credito}</div> : null}
      </div>
    </div>
  );
}

/* ── Las respuestas (las rutas solo leen los datos y llaman aquí) ─────────── */

/**
 * Un 404 de verdad, como el del proxy: apagado, desconocido o sin la carrera.
 * Sin decir qué falta.
 */
export function imagenNoEncontrada(): Response {
  return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/**
 * Una hora en el navegador y en la CDN, y un día sirviendo la vieja mientras
 * se rehace: la carrera cambia poco. El proxy va antes que la caché: apagar el
 * formulario sigue dando 404 al momento.
 */
export const CACHE_DE_LAS_IMAGENES = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

/** La vista previa del enlace (1200 × 630), o el 404. */
export async function respuestaDelEnlace(d: DatosParaCompartir | null): Promise<Response> {
  if (!d) return imagenNoEncontrada();
  const [fonts, foto] = await Promise.all([fuentesDeLaImagen(), d.foto ? fotoComoDato(d.foto.src) : null]);
  return new ImageResponse(<TarjetaDelEnlace d={d} foto={foto} />, { ...TAMANO_DEL_ENLACE, fonts, headers: { "Cache-Control": CACHE_DE_LAS_IMAGENES } });
}

/** La historia de Instagram (1080 × 1920), o el 404. Se guarda como `historia-<carrera>.png`. */
export async function respuestaDeLaHistoria(d: DatosParaCompartir | null): Promise<Response> {
  if (!d) return imagenNoEncontrada();
  const [fonts, foto] = await Promise.all([fuentesDeLaImagen(), d.foto ? fotoComoDato(d.foto.src) : null]);
  return new ImageResponse(<HistoriaDeLaCarrera d={d} foto={foto} />, {
    ...TAMANO_DE_LA_HISTORIA,
    fonts,
    headers: { "Cache-Control": CACHE_DE_LAS_IMAGENES, "Content-Disposition": `inline; filename="historia-${d.clave}.png"` },
  });
}

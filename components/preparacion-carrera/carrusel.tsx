/**
 * EL CARRUSEL DE INSTAGRAM de una carrera (4 diapositivas de 1080 × 1350, 4:5),
 * dibujado con `ImageResponse` de `next/og` como la historia
 * (`imagenes-para-compartir.tsx`: su paleta Noche y latón, su letra y su
 * wordmark). Lo sirve `app/preparar/[entrenador]/[carrera]/carrusel/[n]/route.tsx`.
 *   1. El gancho (el tiempo del día), el mapa del recorrido con la línea
 *      coloreada por el viento de cada tramo (el de la guía publicada,
 *      `guia-para-el-carrusel.ts`) y la franja con las cifras de la previsión.
 *      Con viento que marca, la leyenda de colores; sin él, una línea («Poco
 *      viento: ritmo parejo…») y el mapa sin píldoras. Sin mapa, el esquema de
 *      los tramos de la guía; sin tramos, solo el gancho.
 *   2. Lo que trae la guía gratis.
 *   3. Lo que cambia con el plan personal.
 *   4. El cierre: «Comenta SEVILLA y te paso la guía», sobre la foto del sitio.
 * Los textos, en `textos-del-carrusel.ts`. Satori: solo flexbox, todo en `style`.
 * El SVG del mapa va como imagen SIN textos (resvg no tiene letra para él): sus
 * textos se pintan encima, en su sitio, con la letra de Nexo.
 */
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";

import type { DatosDelCarrusel } from "@/lib/preparacion-carrera/compartir/carrusel-datos";
import { fotoComoDato } from "@/lib/preparacion-carrera/compartir/foto";
import { FAMILIA, fuentesDeLaImagen } from "@/lib/preparacion-carrera/compartir/fuentes";
import type { MapaDelCarrusel, TramoDeLaGuia, VientoDeLaGuia } from "@/lib/preparacion-carrera/compartir/guia-para-el-carrusel";
import { cuerpoDelNombre, type DatosParaCompartir } from "@/lib/preparacion-carrera/compartir/textos";
import { diaDeLaCarrera, textosDelCarrusel, type Diapositiva } from "@/lib/preparacion-carrera/compartir/textos-del-carrusel";
import { ATRIBUCION_DEL_MAPA } from "@/lib/preparacion-carrera/mapa/plano";

import { COLOR_DEL_VIENTO } from "./grafica-del-ritmo";
import { CIELO, Fecha, Fondo, imagenNoEncontrada, LATON_CLARO, NOCHE, ORO, PAPEL, PAPEL_92, SOMBRA, Wordmark } from "./imagenes-para-compartir";

export const TAMANO_DEL_CARRUSEL = { width: 1080, height: 1350 } as const;

/** Los márgenes: el perfil de Instagram recorta la rejilla a 3:4 (≈ 34 px por lado); el texto, bien dentro. */
const MARGEN = 76;
const ANCHO_UTIL = TAMANO_DEL_CARRUSEL.width - 2 * MARGEN;

/**
 * El hueco del mapa en la diapositiva 1 (su forma la usa el recorte: `ASPECTO_DEL_MAPA`): a la izquierda, más
 * alto que ancho, porque un recorrido de ciudad suele ser así y el recorte lo coge ENTERO (SALIDA, META y los
 * puestos) sin alejarse; a la derecha, la columna de la leyenda y el tiempo.
 */
const HUECO_DEL_MAPA = { ancho: 612, alto: 880 } as const;
const HUECO_DE_LA_COLUMNA = ANCHO_UTIL - HUECO_DEL_MAPA.ancho - 28;
export const ASPECTO_DEL_MAPA = HUECO_DEL_MAPA.ancho / HUECO_DEL_MAPA.alto;

const TINTA = "#121a26";
const TINTA_2 = "#5b6270";
const PAPEL_60 = "rgba(247, 245, 240, 0.6)";
const PAPEL_70 = "rgba(247, 245, 240, 0.72)";
/** Los colores del viento de la guía (`grafica-del-ritmo.tsx`); flojo, en tinta como en su leyenda. */
const COLOR: Record<VientoDeLaGuia, string> = { ...COLOR_DEL_VIENTO, flojo: TINTA };
const NOMBRE_DEL_VIENTO: Record<VientoDeLaGuia, string> = { cara: "de cara", favor: "a favor", lado: "de lado", flojo: "flojo" };
/** Más corto que «Mapa: OpenFreeMap © OpenMapTiles · Datos © OpenStreetMap…» de la guía, con lo que pide cada licencia. */
const CREDITO_DEL_MAPA = ATRIBUCION_DEL_MAPA.replace(/ · openstreetmap\.org\/copyright$/, "");

/* ── El marco común ──────────────────────────────────────────────────────── */

function Marco({ d, children, fondo, cabecera = true }: { d: DatosParaCompartir; children: ReactNode; fondo?: ReactNode; cabecera?: boolean }) {
  const { width, height } = TAMANO_DEL_CARRUSEL;
  const dia = diaDeLaCarrera(d.fecha);
  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width, height, padding: `60px ${MARGEN}px 54px`, backgroundColor: NOCHE, ...(fondo ? {} : { backgroundImage: CIELO }), color: PAPEL, fontFamily: FAMILIA }}>
      {fondo}
      {cabecera ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28, fontWeight: 700, color: LATON_CLARO, lineHeight: 1 }}>
          <span>{d.carrera}</span>
          {dia ? <span style={{ color: PAPEL_70, fontWeight: 600 }}>{dia}</span> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

function Pie({ d, credito }: { d: DatosParaCompartir; credito?: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 600, color: PAPEL_92, lineHeight: 1 }}>{d.entrenador}</div>
        <Wordmark cuerpo={40} />
      </div>
      {credito ? <div style={{ display: "flex", marginTop: 14, fontSize: 18, fontWeight: 600, color: PAPEL_60, lineHeight: 1.25 }}>{credito}</div> : null}
    </div>
  );
}

/* ── 1 · El mapa y el gancho ─────────────────────────────────────────────── */

/** El mapa de la guía (sin textos) con sus textos encima, en su sitio, a la escala del hueco. */
function MapaConTextos({ mapa }: { mapa: MapaDelCarrusel }) {
  const { ancho, alto } = HUECO_DEL_MAPA;
  const s = ancho / mapa.caja.ancho;
  const src = `data:image/svg+xml;base64,${Buffer.from(mapa.svg).toString("base64")}`;
  const px = (x: number) => (x - mapa.caja.x) * s;
  const py = (y: number) => (y - mapa.caja.y) * s;
  return (
    <div style={{ position: "relative", display: "flex", width: ancho, height: alto, borderRadius: 28, overflow: "hidden", backgroundColor: "#f2f3f0" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori, no el navegador */}
      <img src={src} width={ancho} height={alto} style={{ position: "absolute", top: 0, left: 0, width: ancho, height: alto }} alt="" />
      {mapa.textos.map((t, i) => {
        if (t.pildora) {
          // La etiqueta del tramo (el viento): una píldora más grande que en la guía, centrada en su sitio.
          const letra = Math.round(Math.min(46, Math.max(34, t.letra * s)));
          const caja = { ancho: Math.round(letra * (0.62 * t.texto.length + 0.9)), alto: Math.round(letra * 1.5) };
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: px(t.x) - caja.ancho / 2,
                top: py(t.y) - caja.alto / 2,
                width: caja.ancho,
                height: caja.alto,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                backgroundColor: "#fff",
                border: `${Math.round(letra / 9)}px solid ${t.pildora.color}`,
                color: t.pildora.color,
                fontSize: letra,
                fontWeight: 900,
                lineHeight: 1,
              }}
            >
              {t.texto}
            </div>
          );
        }
        const letra = t.letra * s;
        const ancho2 = 900;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: px(t.x) - ancho2 / 2,
              top: py(t.y) - letra * 0.84,
              width: ancho2,
              display: "flex",
              justifyContent: "center",
              fontSize: letra,
              fontWeight: t.peso >= 750 ? 900 : t.peso >= 650 ? 700 : 600,
              letterSpacing: t.espaciado * s,
              color: t.color,
              lineHeight: 1,
              ...(t.halo ? { textShadow: "0 0 3px #fff, 0 0 3px #fff, 0 0 3px #fff, 0 0 6px #fff" } : {}),
            }}
          >
            {t.texto}
          </div>
        );
      })}
    </div>
  );
}

/** Sin mapa: los tramos de la guía en una barra, cada uno con su viento (el esquema simple). */
function EsquemaDeTramos({ tramos }: { tramos: TramoDeLaGuia[] }) {
  const largo = (t: TramoDeLaGuia) => {
    const [a, b] = t.km.split("–").map((x) => Number(x.replace(",", ".")));
    return Math.max(0.3, (b ?? 0) - (a ?? 0));
  };
  const total = tramos.reduce((s, t) => s + largo(t), 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: ANCHO_UTIL, padding: 36, borderRadius: 28, backgroundColor: PAPEL, color: TINTA }}>
      <div style={{ display: "flex", width: "100%", height: 64, borderRadius: 14, overflow: "hidden" }}>
        {tramos.map((t, i) => (
          <div key={i} style={{ display: "flex", width: `${(largo(t) / total) * 100}%`, height: 64, backgroundColor: COLOR[t.viento], ...(i < tramos.length - 1 ? { borderRight: "4px solid #fff" } : {}) }} />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
        {tramos.map((t, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", fontSize: 32, fontWeight: 700, lineHeight: 1.6 }}>
            <div style={{ display: "flex", width: 22, height: 22, borderRadius: 6, backgroundColor: COLOR[t.viento], marginRight: 16 }} />
            <span style={{ width: 240 }}>km {t.km}</span>
            <span style={{ color: TINTA_2, fontWeight: 600 }}>{t.viento === "flojo" ? "viento flojo" : `${NOMBRE_DEL_VIENTO[t.viento]}${t.kmh ? `, ${t.kmh} km/h` : ""}`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Una tarjeta blanca de la columna (la leyenda o «Poco viento»), con su rótulo en versalitas. */
function Tarjeta({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: HUECO_DE_LA_COLUMNA, padding: "20px 22px 10px", borderRadius: 22, backgroundColor: PAPEL, color: TINTA }}>
      <div style={{ display: "flex", fontSize: 22, fontWeight: 900, letterSpacing: 1.5, textTransform: "uppercase", color: TINTA_2, lineHeight: 1, marginBottom: 14 }}>{rotulo}</div>
      {children}
    </div>
  );
}

/** La leyenda del viento (solo los colores que salen), cada uno con su flecha, como las píldoras. */
function LeyendaDelViento({ tramos }: { tramos: TramoDeLaGuia[] }) {
  const hay = (["cara", "favor", "lado", "flojo"] as const).filter((v) => tramos.some((t) => t.viento === v));
  const texto: Record<VientoDeLaGuia, string> = { cara: "↓ de cara", favor: "↑ a favor", lado: "↔ de lado", flojo: "flojo" };
  return (
    <Tarjeta rotulo="Viento">
      {hay.map((v) => (
        <div key={v} style={{ display: "flex", alignItems: "center", fontSize: 30, fontWeight: 900, lineHeight: 1, marginBottom: 14, color: v === "flojo" ? TINTA : COLOR[v] }}>
          <div style={{ display: "flex", width: 36, height: 12, borderRadius: 6, backgroundColor: COLOR[v], marginRight: 14 }} />
          <span>{texto[v]}</span>
        </div>
      ))}
      <div style={{ display: "flex", fontSize: 21, fontWeight: 700, color: TINTA_2, lineHeight: 1, marginTop: 2, marginBottom: 10 }}>el número: km/h</div>
    </Tarjeta>
  );
}

/** Sin viento que marque: «Poco viento» de rótulo y el resto («ritmo parejo de principio a fin») debajo. */
function SinViento({ texto }: { texto: string }) {
  const [cabeza, ...resto] = texto.split(": ");
  return (
    <Tarjeta rotulo={resto.length > 0 ? cabeza! : "Viento"}>
      <div style={{ display: "flex", fontSize: 30, fontWeight: 900, lineHeight: 1.12, marginBottom: 12, letterSpacing: -0.4, textWrap: "balance" }}>{resto.length > 0 ? resto.join(": ") : texto}</div>
    </Tarjeta>
  );
}

type TiempoDelCarrusel = NonNullable<ReturnType<typeof textosDelCarrusel>["tiempo"]>;

/** Las cifras del tiempo que trae la guía, una debajo de otra, y cuándo se consultó (abajo del todo). */
function TiempoEnColumna({ tiempo }: { tiempo: TiempoDelCarrusel }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, marginTop: 30 }}>
      {tiempo.cifras.map((c, i) => (
        <div key={c.rotulo} style={{ display: "flex", flexDirection: "column", paddingTop: i === 0 ? 0 : 20, marginTop: i === 0 ? 0 : 20, ...(i === 0 ? {} : { borderTop: "2px solid rgba(217, 173, 102, 0.3)" }) }}>
          <div style={{ display: "flex", fontSize: c.cifra.length > 9 ? 42 : 48, fontWeight: 900, letterSpacing: -1, color: LATON_CLARO, lineHeight: 1 }}>{c.cifra}</div>
          <div style={{ display: "flex", marginTop: 8, fontSize: 26, fontWeight: 600, color: PAPEL_70, lineHeight: 1 }}>{c.rotulo}</div>
        </div>
      ))}
      {tiempo.consulta ? <div style={{ display: "flex", marginTop: "auto", fontSize: 26, fontWeight: 700, color: PAPEL_92, lineHeight: 1.25 }}>{tiempo.consulta}</div> : null}
    </div>
  );
}

/** Sin mapa: el tiempo en una franja de lado a lado, bajo el esquema de tramos. */
function FranjaDelTiempo({ tiempo }: { tiempo: TiempoDelCarrusel }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
      <div style={{ display: "flex", width: ANCHO_UTIL }}>
        {tiempo.cifras.map((c, i) => (
          <div key={c.rotulo} style={{ display: "flex", flexDirection: "column", flex: 1, ...(i === 0 ? {} : { paddingLeft: 26, borderLeft: "2px solid rgba(217, 173, 102, 0.35)" }) }}>
            <div style={{ display: "flex", fontSize: 48, fontWeight: 900, letterSpacing: -1, color: LATON_CLARO, lineHeight: 1 }}>{c.cifra}</div>
            <div style={{ display: "flex", marginTop: 8, fontSize: 26, fontWeight: 600, color: PAPEL_70, lineHeight: 1 }}>{c.rotulo}</div>
          </div>
        ))}
      </div>
      {tiempo.consulta ? <div style={{ display: "flex", marginTop: 18, fontSize: 27, fontWeight: 700, color: PAPEL_92, lineHeight: 1.2 }}>{tiempo.consulta}</div> : null}
    </div>
  );
}

export function DiapositivaDelMapa({ datos }: { datos: DatosDelCarrusel }) {
  const { d, guia } = datos;
  const t = textosDelCarrusel(d, guia);
  const tramos = guia?.tramos ?? [];
  const cuerpo = guia?.mapa ? 64 : 78;
  return (
    <Marco d={d}>
      <div style={{ display: "flex", marginTop: 26, fontSize: cuerpo, fontWeight: 900, lineHeight: 1.02, letterSpacing: -0.03 * cuerpo, textWrap: "balance" }}>{t.gancho}</div>
      {guia?.mapa ? (
        <div style={{ display: "flex", marginTop: 28 }}>
          <MapaConTextos mapa={guia.mapa} />
          <div style={{ display: "flex", flexDirection: "column", width: HUECO_DE_LA_COLUMNA, height: HUECO_DEL_MAPA.alto, marginLeft: 28 }}>
            {t.ritmo === "viento" ? <LeyendaDelViento tramos={tramos} /> : t.sinViento ? <SinViento texto={t.sinViento} /> : null}
            {t.tiempo ? <TiempoEnColumna tiempo={t.tiempo} /> : null}
          </div>
        </div>
      ) : (
        <>
          {tramos.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 36 }}>
              {t.sinViento ? <div style={{ display: "flex", marginBottom: 20, fontSize: 34, fontWeight: 900, color: PAPEL, lineHeight: 1.15 }}>{t.sinViento}</div> : null}
              <EsquemaDeTramos tramos={tramos} />
            </div>
          ) : null}
          {t.tiempo ? <FranjaDelTiempo tiempo={t.tiempo} /> : null}
        </>
      )}
      <Pie d={d} credito={[t.creditoDelTiempo, guia?.mapa ? CREDITO_DEL_MAPA : null].filter(Boolean).join(" ") || null} />
    </Marco>
  );
}

/* ── 2 · La guía gratis ──────────────────────────────────────────────────── */

function Titulo({ children, cuerpo = 76 }: { children: ReactNode; cuerpo?: number }) {
  return <div style={{ display: "flex", marginTop: 44, fontSize: cuerpo, fontWeight: 900, lineHeight: 1.02, letterSpacing: -0.03 * cuerpo, textWrap: "balance" }}>{children}</div>;
}

export function DiapositivaDeLaGuia({ datos }: { datos: DatosDelCarrusel }) {
  const { d, guia } = datos;
  const t = textosDelCarrusel(d, guia).guia;
  return (
    <Marco d={d}>
      <Titulo cuerpo={88}>{t.titulo}</Titulo>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 52 }}>
        {t.filas.map((f, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", paddingTop: 36, paddingBottom: 36, ...(i === 0 ? {} : { borderTop: "2px solid rgba(217, 173, 102, 0.28)" }) }}>
            <div style={{ display: "flex", width: 236, flexShrink: 0, fontSize: f.cifra.length > 5 ? 62 : f.cifra.length > 3 ? 70 : 92, fontWeight: 900, letterSpacing: -2, color: LATON_CLARO, lineHeight: 1 }}>{f.cifra || "·"}</div>
            <div style={{ display: "flex", flex: 1, fontSize: 46, fontWeight: 600, lineHeight: 1.2, color: PAPEL }}>{f.texto}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 26, padding: "14px 26px", borderRadius: 999, backgroundImage: ORO, color: NOCHE, fontSize: 30, fontWeight: 900, lineHeight: 1 }}>{t.pie}</div>
      <Pie d={d} />
    </Marco>
  );
}

/* ── 3 · El plan personal ────────────────────────────────────────────────── */

export function DiapositivaDelPlan({ datos }: { datos: DatosDelCarrusel }) {
  const { d } = datos;
  const t = textosDelCarrusel(d, datos.guia).plan;
  return (
    <Marco d={d}>
      <Titulo cuerpo={88}>{t.titulo}</Titulo>
      <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 34, padding: "14px 26px", borderRadius: 999, backgroundImage: ORO, color: NOCHE, fontSize: 30, fontWeight: 900, lineHeight: 1 }}>{t.subtitulo}</div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 64 }}>
        {t.filas.map((f, i) => (
          <div key={i} style={{ display: "flex", alignItems: "flex-start", marginBottom: 54 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 76, height: 76, flexShrink: 0, borderRadius: 999, border: `4px solid ${LATON_CLARO}`, color: LATON_CLARO, fontSize: 40, fontWeight: 900, lineHeight: 1, marginRight: 32 }}>{i + 1}</div>
            <div style={{ display: "flex", flex: 1, fontSize: 48, fontWeight: 600, lineHeight: 1.2, color: PAPEL, marginTop: 2 }}>{f}</div>
          </div>
        ))}
      </div>
      <Pie d={d} />
    </Marco>
  );
}

/* ── 4 · El cierre ───────────────────────────────────────────────────────── */

export function DiapositivaDelCierre({ datos, foto }: { datos: DatosDelCarrusel; foto: string | null }) {
  const { d } = datos;
  const { width, height } = TAMANO_DEL_CARRUSEL;
  const t = textosDelCarrusel(d, datos.guia).cierre;
  const velo =
    "linear-gradient(180deg, rgba(18, 26, 38, 0.72) 0%, rgba(18, 26, 38, 0.35) 30%, rgba(18, 26, 38, 0.55) 55%, rgba(18, 26, 38, 0.96) 85%), linear-gradient(115deg, rgba(201, 154, 85, 0.35), rgba(201, 154, 85, 0) 45%)";
  const nombre = cuerpoDelNombre(d.carrera, 86);
  return (
    <Marco d={d} cabecera={false} fondo={<Fondo foto={foto} ancho={width} alto={height} velo={velo} />}>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 170 }}>
        <div style={{ display: "flex", fontSize: 120, fontWeight: 900, lineHeight: 1, letterSpacing: -3.6, textShadow: SOMBRA }}>{t.comenta}</div>
        <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 20, padding: "16px 40px 20px", borderRadius: 30, backgroundImage: ORO, color: NOCHE, fontSize: 150, fontWeight: 900, lineHeight: 1, letterSpacing: -2 }}>{t.palabra}</div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 96, fontWeight: 900, lineHeight: 1.02, letterSpacing: -2.9, textShadow: SOMBRA }}>{t.resto}</div>
        <div style={{ display: "flex", marginTop: 34, fontSize: 40, fontWeight: 600, color: PAPEL_92, lineHeight: 1.2, textShadow: SOMBRA }}>{t.detalle}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", marginBottom: 40 }}>
        <Fecha d={d} cuerpo={30} />
        <div style={{ display: "flex", marginTop: 18, fontSize: nombre, fontWeight: 900, lineHeight: 0.98, letterSpacing: -0.035 * nombre, textShadow: SOMBRA }}>{d.carrera}</div>
      </div>
      <Pie d={d} credito={foto && d.foto ? d.foto.credito : null} />
    </Marco>
  );
}

/* ── La respuesta ────────────────────────────────────────────────────────── */

/** Cinco minutos: la diapositiva 1 sigue a la guía publicada (que se puede volver a publicar con otra previsión). */
const CACHE_DEL_CARRUSEL = "public, max-age=300, s-maxage=300, stale-while-revalidate=3600";

/** La diapositiva `n` (1080 × 1350), o el 404. Se guarda como `carrusel-<carrera>-<n>.png`. */
export async function respuestaDelCarrusel(datos: DatosDelCarrusel | null, n: Diapositiva | null): Promise<Response> {
  if (!datos || !n) return imagenNoEncontrada();
  const [fonts, foto] = await Promise.all([fuentesDeLaImagen(), n === 4 && datos.d.foto ? fotoComoDato(datos.d.foto.src) : null]);
  const dibujo =
    n === 1 ? <DiapositivaDelMapa datos={datos} /> : n === 2 ? <DiapositivaDeLaGuia datos={datos} /> : n === 3 ? <DiapositivaDelPlan datos={datos} /> : <DiapositivaDelCierre datos={datos} foto={foto} />;
  return new ImageResponse(dibujo, {
    ...TAMANO_DEL_CARRUSEL,
    fonts,
    headers: { "Cache-Control": CACHE_DEL_CARRUSEL, "Content-Disposition": `inline; filename="carrusel-${datos.d.clave}-${n}.png"` },
  });
}

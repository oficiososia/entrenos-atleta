/**
 * LAS DOS IMÁGENES DEL DÍA DE LA CARRERA, en PNG y en el SERVIDOR (`ImageResponse` de
 * `next/og`, como `imagenes-para-compartir.tsx`): LA FICHA DEL DÍA (la mañana, el ritmo de
 * salida y los km de geles y puestos: se abre en Fotos sin cobertura) y EL FONDO DE PANTALLA
 * (el ritmo por tramos, los geles y los puestos, entre las zonas seguras del bloqueo).
 * Lo que llevan es `contenidoDelFondo` (`lib/preparacion-carrera/exportar/fondo.ts`): aquí
 * solo se pinta, con la letra de Nexo y el lenguaje de la portada del plan (Noche, latón y
 * 900). Un PNG con su dirección se guarda con «Guardar imagen» o manteniéndolo pulsado,
 * también en el navegador de Instagram, donde no hay descargas.
 *
 * Satori: solo flexbox y un subconjunto de CSS, todo en `style`, y SIN fragmentos (cada
 * bloque, en su columna). La letra no se encoge sola: el tamaño se reparte como en el SVG
 * (`filasDelContenido`) y lo largo se corta con puntos suspensivos (nunca salta de línea).
 * Lo sirve `app/preparar/mis-datos/[ficha]/dia.png/route.tsx` (y la muestra, la suya).
 */
import { ImageResponse } from "next/og";
import type { CSSProperties, ReactNode } from "react";

import { FAMILIA, fuentesDeLaImagen } from "@/lib/preparacion-carrera/compartir/fuentes";
import {
  COLOR_DEL_FONDO,
  contenidoDelFondo,
  enLineas,
  filasDelContenido,
  KM_POR_LINEA,
  nombreDelFondo,
  tamanoDelFondo,
  ZONA_DE_LA_FICHA,
  ZONA_SEGURA,
  type ContenidoDelFondo,
  type MarcaDeKm,
  type ModoDelFondo,
} from "@/lib/preparacion-carrera/exportar/fondo";
import type { PlanParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { tamanoQueCabe } from "@/lib/preparacion-carrera/exportar/pulsera";
import { conAlfa } from "@/lib/ui/con-alfa";
import { marca } from "@/marcas";

import { ORO } from "./imagenes-para-compartir";

/**
 * La paleta del fondo (`COLOR_DEL_FONDO`, espejo del entrenador) con lo de la
 * marca sacado del KIT (`marca.colores`): Satori no lee `var()`. Con Nexo, los
 * mismos valores. `suave` y `raya` son grises de Noche que el kit no trae.
 */
const C = { ...COLOR_DEL_FONDO, fondo: marca.colores.tinta, texto: marca.colores.papel, laton: marca.colores.acentoVivo.claro };
const CIELO = `radial-gradient(circle at 90% 0%, ${conAlfa(marca.colores.acentoVivo.claro, 0.3)}, ${conAlfa(marca.colores.acentoVivo.claro, 0)} 55%), linear-gradient(165deg, #1c2a3f 0%, ${C.fondo} 70%)`;
const COLUMNA: CSSProperties = { display: "flex", flexDirection: "column" };
const UNA_LINEA: CSSProperties = { display: "flex", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
const CIFRAS: CSSProperties = { fontWeight: 900, fontVariantNumeric: "tabular-nums" };

export function ImagenDelDia({ c, ancho: W, alto: H }: { c: ContenidoDelFondo; ancho: number; alto: number }) {
  const zona = c.modo === "ficha" ? ZONA_DE_LA_FICHA : ZONA_SEGURA;
  const u = W / 100;
  const x0 = 7 * u;
  const ancho = W - 2 * x0;
  const y0 = H * zona.arriba;
  const y1 = H * (1 - zona.abajo);
  const fila = Math.min(9 * u, (y1 - y0) / filasDelContenido(c));
  const letra = Math.floor(fila * 0.66);
  const px = (f: number) => Math.round(letra * f);
  const suave = (f: number): CSSProperties => ({ ...UNA_LINEA, fontSize: px(f), fontWeight: 600, color: C.suave });

  const cabecera = (s: string): ReactNode => (
    <div style={{ display: "flex", alignItems: "center", marginTop: fila * 0.65, marginBottom: fila * 0.1, height: fila * 0.85 }}>
      <div style={{ display: "flex", padding: `${px(0.14)}px ${px(0.5)}px`, borderRadius: 999, backgroundImage: ORO, color: C.fondo, fontSize: px(0.5), fontWeight: 900, letterSpacing: letra * 0.07, textTransform: "uppercase" }}>{s}</div>
      <div style={{ display: "flex", flex: 1, height: Math.max(2, u * 0.25), marginLeft: u * 2, backgroundColor: C.raya }} />
    </div>
  );
  const lista = (marcas: MarcaDeKm[]): ReactNode => (
    <div style={COLUMNA}>
      {enLineas(marcas).map((linea, i) => (
        <div key={i} style={{ display: "flex", height: fila, alignItems: "center" }}>
          {linea.map((m, j) => (
            <div key={j} style={{ ...CIFRAS, display: "flex", width: `${100 / KM_POR_LINEA}%`, alignItems: "center", fontSize: letra }}>
              <span>{m.km}</span>
              {m.letra ? <span style={{ marginLeft: u * 0.8, color: C.laton, fontSize: px(0.72) }}>{m.letra}</span> : null}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
  const titulo = Math.round(tamanoQueCabe(c.titulo, ancho, letra * 1.15));

  return (
    <div style={{ display: "flex", width: W, height: H, backgroundImage: CIELO, color: C.texto, fontFamily: FAMILIA, position: "relative" }}>
      <div style={{ ...COLUMNA, position: "absolute", left: x0, top: y0, width: ancho, height: y1 - y0 }}>
        <div style={{ ...UNA_LINEA, fontSize: titulo, fontWeight: 900, letterSpacing: -0.02 * titulo, lineHeight: 1.1 }}>{c.titulo}</div>
        {c.linea ? <div style={{ ...suave(0.62), marginTop: fila * 0.15 }}>{c.linea}</div> : null}

        {c.manana.length ? (
          <div style={COLUMNA}>
            {cabecera("La mañana")}
            {c.manana.map((f) => (
              <div key={f.que} style={{ display: "flex", height: fila, alignItems: "center", color: f.fuerte ? C.laton : C.texto }}>
                <div style={{ ...COLUMNA, width: "44%" }}>
                  {f.antes ? <div style={{ ...suave(0.36), lineHeight: 1 }}>antes de</div> : null}
                  <div style={{ ...UNA_LINEA, ...CIFRAS, fontSize: Math.round(tamanoQueCabe(f.hora, ancho * 0.42, letra)), lineHeight: 1.05 }}>{f.hora}</div>
                </div>
                <div style={{ ...COLUMNA, width: "56%" }}>
                  <div style={{ ...UNA_LINEA, fontSize: px(0.8), fontWeight: 700 }}>{f.que}</div>
                  {f.detalle ? <div style={suave(0.46)}>{f.detalle}</div> : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {c.ritmo ? (
          <div style={COLUMNA}>
            {cabecera(c.ritmo.titulo)}
            {c.ritmo.filas.map((f) => (
              <div key={f.km} style={{ display: "flex", height: fila, alignItems: "center", justifyContent: "space-between" }}>
                <div style={suave(0.72)}>{`km ${f.km}`}</div>
                <div style={{ ...CIFRAS, display: "flex", fontSize: px(1.1) }}>{f.ritmo}</div>
              </div>
            ))}
            {c.ritmo.nota ? <div style={{ ...suave(0.48), height: fila * 0.7, alignItems: "center" }}>{c.ritmo.nota}</div> : null}
          </div>
        ) : null}

        {c.geles ? (
          <div style={COLUMNA}>
            {cabecera(c.geles.titulo)}
            {lista(c.geles.marcas)}
            {c.geles.leyenda.map((l) => (
              <div key={l} style={{ ...suave(0.48), height: fila * 0.7, alignItems: "center" }}>
                {l}
              </div>
            ))}
          </div>
        ) : null}

        {c.puestos ? (
          <div style={COLUMNA}>
            {cabecera(c.puestos.titulo)}
            {lista(c.puestos.marcas)}
          </div>
        ) : null}
      </div>
      {/* En la ficha, el nombre abajo (en el fondo, abajo están la linterna y la cámara: nada). */}
      {c.modo === "ficha" ? <div style={{ display: "flex", position: "absolute", right: x0, bottom: H * 0.025, fontSize: Math.round(u * 3.2), fontWeight: 700, letterSpacing: -0.04 * u * 3.2, color: C.suave }}>Nexo</div> : null}
    </div>
  );
}

/** El PNG de la imagen del día (`modo`), del tamaño de la pantalla pedida. Personal: sin caché compartida. */
export async function respuestaDeLaImagenDelDia(plan: PlanParaLlevar, modo: ModoDelFondo, pantalla: { ancho: number; alto: number }): Promise<Response> {
  const { ancho, alto } = tamanoDelFondo(pantalla.ancho, pantalla.alto);
  const fonts = await fuentesDeLaImagen();
  return new ImageResponse(<ImagenDelDia c={contenidoDelFondo(plan, modo)} ancho={ancho} alto={alto} />, {
    width: ancho,
    height: alto,
    fonts,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${nombreDelFondo(plan, { ancho, alto }, modo)}"`,
      "X-Robots-Tag": "noindex",
    },
  });
}

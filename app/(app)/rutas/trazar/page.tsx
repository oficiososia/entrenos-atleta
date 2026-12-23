import { Suspense } from "react";
import type { Metadata } from "next";

import { requireAthlete } from "@/lib/auth";
import { decodificarRuta } from "@/lib/rutas/forma-de-la-ruta";
import type { DeporteDeRuta } from "@/lib/rutas/paso-por-la-ruta";
import { leerZonaHabitual } from "@/lib/rutas/trazas-queries";
import { puntosDePasoDeUnaLinea } from "@/lib/rutas/trazar";
import { leerOrigenDeRuta, leerSegmento } from "@/lib/segmentos/segmentos-queries";
import { TrazarEsqueleto } from "@/components/rutas/esqueletos";
import { MarcoDeRuta } from "@/components/rutas/marco";
import { ModosDeNuevaRuta } from "@/components/rutas/modos-de-nueva-ruta";
import { NotaDeRutas } from "@/components/rutas/seccion";
import { TrazarRecorrido, type PartidaDelTrazado } from "@/components/rutas/trazar-recorrido";

export const metadata: Metadata = { title: "Trazar un recorrido" };

/**
 * TRAZAR UN RECORRIDO (encargo del 20-dic-2026): la tercera forma de añadir una
 * ruta, junto al GPX y a los pueblos de paso. El atleta toca puntos en el mapa
 * y el recorrido sale por carreteras o caminos (BRouter, en el servidor); lo
 * guarda en «Mis rutas» o lo baja en GPX para el reloj
 * (`TrazarRecorrido`).
 *
 * Puede PARTIR de algo suyo, por su id en la URL (nunca coordenadas):
 *   · `?segmento=<id>`: un segmento (suyo o de su entrenador con algún paso
 *     suyo) — desde su ficha, «Trazar un recorrido»;
 *   · `?ruta=<id>`: una ruta guardada — para volver a trazarla o alargarla.
 * Su línea se ve debajo y sus puntos de paso ya están puestos para que BRouter
 * la siga.
 *
 * Con la base de iPhone de Ajustes (23-dic-2026): la cabecera de las
 * subpantallas, con «‹ Mis rutas» (`MarcoDeRuta`).
 */
export default async function TrazarPage({ searchParams }: { searchParams: Promise<{ segmento?: string | string[]; ruta?: string | string[] }> }) {
  const sp = await searchParams;
  await requireAthlete();
  const segmentoId = typeof sp.segmento === "string" ? sp.segmento : null;
  const rutaId = typeof sp.ruta === "string" ? sp.ruta : null;
  const desdeAlgo = segmentoId != null || rutaId != null;

  return (
    <MarcoDeRuta
      titulo={desdeAlgo ? "Trazar un recorrido" : "Nueva ruta"}
      descripcion={
        desdeAlgo
          ? "Toca puntos en el mapa para seguirlo o alargarlo."
          : "Con un GPX, con sus pueblos de paso o tocando puntos en el mapa."
      }
      extra={desdeAlgo ? undefined : <ModosDeNuevaRuta actual="mapa" />}
    >
      <Suspense fallback={<TrazarEsqueleto />}>
        <ElTrazado segmentoId={segmentoId} rutaId={rutaId} />
      </Suspense>
    </MarcoDeRuta>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function laPartida(segmentoId: string | null, rutaId: string | null): Promise<{ partida: PartidaDelTrazado; deporte: DeporteDeRuta } | null> {
  if (segmentoId && UUID.test(segmentoId)) {
    const s = await leerSegmento(segmentoId);
    if (s.estado !== "ok" || !s.datos) return null;
    const linea = s.datos.segmento.puntos.map(([lat, lon]) => ({ lat, lon }));
    return {
      deporte: s.datos.segmento.deporte,
      partida: { de: "segmento", nombre: s.datos.segmento.nombre, linea, puntosDePaso: puntosDePasoDeUnaLinea(linea) },
    };
  }
  if (rutaId && UUID.test(rutaId)) {
    const r = await leerOrigenDeRuta(rutaId);
    if (r.estado !== "ok" || !r.datos) return null;
    const linea = decodificarRuta(r.datos.puntos, r.datos.alturas).map(({ lat, lon }) => ({ lat, lon }));
    return { deporte: r.datos.deporte, partida: { de: "ruta", nombre: r.datos.nombre, linea, puntosDePaso: puntosDePasoDeUnaLinea(linea) } };
  }
  return null;
}

async function ElTrazado({ segmentoId, rutaId }: { segmentoId: string | null; rutaId: string | null }) {
  const [deLaPartida, zona] = await Promise.all([laPartida(segmentoId, rutaId), leerZonaHabitual()]);
  if ((segmentoId || rutaId) && !deLaPartida) {
    return <NotaDeRutas>{segmentoId ? "Ese segmento ya no está. Vuelve a «Mis rutas» y elige otro." : "Esa ruta ya no está. Vuelve a «Mis rutas» y elige otra."}</NotaDeRutas>;
  }
  return <TrazarRecorrido deporteInicial={deLaPartida?.deporte ?? "bici"} partida={deLaPartida?.partida ?? null} zona={zona} />;
}

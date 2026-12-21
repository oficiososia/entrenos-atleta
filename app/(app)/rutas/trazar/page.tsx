import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireAthlete } from "@/lib/auth";
import { decodificarRuta } from "@/lib/rutas/forma-de-la-ruta";
import type { DeporteDeRuta } from "@/lib/rutas/paso-por-la-ruta";
import { leerZonaHabitual } from "@/lib/rutas/trazas-queries";
import { puntosDePasoDeUnaLinea } from "@/lib/rutas/trazar";
import { leerOrigenDeRuta, leerSegmento } from "@/lib/segmentos/segmentos-queries";
import { Cielo } from "@/components/layout/cielo";
import { Page } from "@/components/layout/layouts";
import { Pantalla, VOLVER } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { ModosDeNuevaRuta } from "@/components/rutas/modos-de-nueva-ruta";
import { TrazarRecorrido, type PartidaDelTrazado } from "@/components/rutas/trazar-recorrido";
import estilosDelMapa from "@/components/rutas/mapa-de-rutas.module.css";
import styles from "@/components/rutas/mis-rutas.module.css";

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
 */
export default async function TrazarPage({ searchParams }: { searchParams: Promise<{ segmento?: string | string[]; ruta?: string | string[] }> }) {
  const sp = await searchParams;
  await requireAthlete();
  const segmentoId = typeof sp.segmento === "string" ? sp.segmento : null;
  const rutaId = typeof sp.ruta === "string" ? sp.ruta : null;
  const desdeAlgo = segmentoId != null || rutaId != null;

  return (
    <Pantalla>
      <Cielo>
        <Page>
          <div className={styles.columna}>
            <header className={`cabecera-marca ${styles.cabecera}`}>
              <Link href="/rutas" transitionTypes={VOLVER} className={`pulsable ${styles.volver}`}>
                <Icon name="atras" className="size-5" aria-hidden />
                Mis rutas
              </Link>
              <h1 className={styles.titular}>{desdeAlgo ? "Trazar un recorrido" : "Nueva ruta"}</h1>
            </header>
            {!desdeAlgo && <ModosDeNuevaRuta actual="mapa" />}
            <Suspense fallback={<div className={`esqueleto ${estilosDelMapa.esqueleto}`} aria-hidden />}>
              <ElTrazado segmentoId={segmentoId} rutaId={rutaId} />
            </Suspense>
          </div>
        </Page>
      </Cielo>
    </Pantalla>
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
    return <p className={`vidrio ${styles.aviso}`}>{segmentoId ? "Ese segmento ya no está." : "Esa ruta ya no está."}</p>;
  }
  return <TrazarRecorrido deporteInicial={deLaPartida?.deporte ?? "bici"} partida={deLaPartida?.partida ?? null} zona={zona} />;
}

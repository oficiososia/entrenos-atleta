"use client";

/**
 * LOS MAPAS INTERACTIVOS, EN SU SITIO DEL INFORME (encargo del dueño, 4-dic). El pintor
 * (`informe-carrera.tsx`, espejo del entrenador: no cambia) pinta los mapas del recorrido en SVG
 * (`mapa-de-la-carrera.tsx`, en `[data-bloque="mapas"]`), los que van al PDF. En pantalla, delante de cada uno se mete su mapa
 * interactivo (`MapaVivoDelRecorrido`, en el mismo orden que `mapas`) y el SVG se esconde
 * (`data-mapa-fijo`; `informe-web.module.css`); al imprimir, al revés: sale el SVG. Lo monta
 * `informe-web.tsx`, como `CapasDelInforme`, sobre lo ya pintado.
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { selectorDeLaSeccion } from "@/lib/preparacion-carrera/capas-del-informe";

export function MapasVivosEnElPapel({ papel, mapas }: { papel: string; mapas: readonly ReactNode[] }) {
  const [sitios, setSitios] = useState<HTMLElement[]>([]);
  useEffect(() => {
    const figuras = [...(document.getElementById(papel)?.querySelectorAll<HTMLElement>(`${selectorDeLaSeccion("recorrido")} [data-bloque="mapas"] > figure`) ?? [])].filter((f) => !f.closest("[data-mapa-vivo]"));
    const nuevos = figuras.slice(0, mapas.length).map((f) => {
      const sitio = document.createElement("div");
      sitio.dataset.sitioDelMapa = "";
      f.before(sitio);
      f.dataset.mapaFijo = "";
      return sitio;
    });
    // Los sitios se acaban de meter en el papel (fuera de React): el estado solo dice dónde pintar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSitios(nuevos);
    return () => {
      for (const f of figuras) delete f.dataset.mapaFijo;
      for (const n of nuevos) n.remove();
    };
  }, [papel, mapas.length]);
  return <>{sitios.map((sitio, i) => createPortal(mapas[i], sitio, `mapa-${i}`))}</>;
}

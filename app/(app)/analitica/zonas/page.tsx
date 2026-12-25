import type { Metadata } from "next";

import { Revelado } from "@/components/layout/transiciones";
import { Detalle } from "@/components/analitica/portada";
import { ZonasInteractivas, type VistaDeZonas } from "@/components/analitica/zonas-interactivas";
import { ZonasEsqueleto } from "@/components/analitica/esqueletos-de-detalle";
import { DIAS_DE_ZONAS, leerZonas } from "@/components/analitica/lecturas";
import { nombreDeZona, pctSuave } from "@/components/analitica/curvas";
import { horasYMinutos } from "@/lib/actividades/volumen-semanal";
import type { LecturaDeZonas } from "@/lib/actividades/cached-queries";
import s from "@/components/analitica/analitica.module.css";

export const metadata: Metadata = { title: "Tiempo en zonas" };

export default function ZonasPage() {
  return (
    <Detalle id="zonas">
      <Revelado fallback={<ZonasEsqueleto />}>
        <Zonas />
      </Revelado>
    </Detalle>
  );
}

function vista(id: VistaDeZonas["id"], etiqueta: string, l: LecturaDeZonas): VistaDeZonas {
  const z = l.ok && l.zonas.totalSeconds > 0 ? l.zonas : null;
  return {
    id,
    etiqueta,
    total: z ? horasYMinutos(z.totalSeconds) : null,
    suave: z ? pctSuave(z.perZone) : 0,
    sesiones: z?.activitiesIncluded ?? 0,
    zonas: (z?.perZone ?? []).map((p) => ({
      z: p.z,
      nombre: nombreDeZona(p.z),
      pct: p.pct,
      tiempo: horasYMinutos(p.seconds),
    })),
  };
}

async function Zonas() {
  // Las tres vistas a la vez (28 días cada una): cambiar de deporte no espera.
  const [todo, bici, carrera] = await Promise.all([leerZonas("all"), leerZonas("ciclismo"), leerZonas("carrera")]);
  if (!todo.ok) {
    return (
      <div className={s.detalle}>
        <div className={s.tarjeta}>
          <p className={s.vacio}>
            <b>No se pudieron leer tus zonas</b>
            Vuelve a entrar en un momento.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className={s.detalle}>
      <ZonasInteractivas
        vistas={[vista("all", "Todo", todo), vista("ciclismo", "Bici", bici), vista("carrera", "Carrera", carrera)]}
        dias={DIAS_DE_ZONAS}
      />
    </div>
  );
}

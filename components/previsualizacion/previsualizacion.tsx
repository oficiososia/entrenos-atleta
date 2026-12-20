import Link from "next/link";

import { EntrenoPorBloquesVista } from "@/components/entreno-por-bloques";
import { PerfilDeZonas } from "@/components/hoy/perfil-de-zonas-vista";
import type { AthleteAssignment } from "@/lib/athlete/queries";
import { disciplineColor, zoneColor } from "@/lib/design/tokens";
import { planDeLaSesion } from "@/lib/fuerza-guiada/plan";
import {
  cantidadDeZona,
  largos,
  metricaDelPorcentaje,
  metros,
  tipoDePrevisualizacion,
  totalesPorZona,
  tramosDeTransicion,
  type SesionDelDia,
} from "@/lib/previsualizacion/previsualizacion";

import styles from "./previsualizacion.module.css";

/**
 * Previsualización de una sesión SEGÚN SU DISCIPLINA, autocontenida: recibe una
 * `AthleteAssignment` y no sabe en qué pantalla está. Se enchufa en Hoy, en el
 * detalle de sesión y en el calendario (en `compacta` para las filas).
 *
 *  · natación → piscina, metros, largos, metros por zona y las series;
 *  · bici / carrera → perfil por zonas y minutos por zona con su % (FTP o ritmo umbral);
 *  · fuerza → ejercicios con series × reps y carga, y el botón a la fuerza guiada.
 *
 * Transición va aparte (`PrevisualizacionDeTransicion`): son VARIAS sesiones del día.
 */
export function PrevisualizacionDeSesion({
  sesion,
  compacta = false,
  enlaceFuerza = true,
}: {
  sesion: AthleteAssignment;
  /** Para filas de calendario: una línea de resumen y el perfil, sin listas. */
  compacta?: boolean;
  /** En fuerza, el botón «Empezar» a `/fuerza/[id]` (no en una sesión ya hecha). */
  enlaceFuerza?: boolean;
}) {
  const tipo = tipoDePrevisualizacion(sesion);
  if (tipo === "fuerza") return <PrevisualizacionDeFuerza sesion={sesion} compacta={compacta} enlace={enlaceFuerza} />;
  if (tipo === "natacion") return <PrevisualizacionDeNatacion sesion={sesion} compacta={compacta} />;
  if (tipo === "bici" || tipo === "carrera") return <PrevisualizacionPorZonas sesion={sesion} tipo={tipo} compacta={compacta} />;
  return null;
}

function TablaDeZonas({ sesion, metrica }: { sesion: AthleteAssignment; metrica: string | null }) {
  const t = totalesPorZona(sesion.structure);
  if (t.zonas.length === 0) return null;
  return (
    <ul className={styles.zonas} aria-label="Por zona">
      {t.zonas.map((z) => {
        const cantidad = cantidadDeZona(z.cantidad, t.unidad);
        return (
          <li key={z.zona} className={styles.zona}>
            <span className={styles.punto} style={{ background: zoneColor(z.zona) }} aria-hidden />
            <span className={styles.zonaNombre}>{z.zona}</span>
            {z.rango ? (
              <span className={styles.zonaRango}>
                {z.rango}
                {metrica ? ` ${metrica}` : ""}
              </span>
            ) : null}
            {cantidad ? <span className={styles.zonaCantidad}>{cantidad}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function PrevisualizacionDeNatacion({ sesion, compacta = false }: { sesion: AthleteAssignment; compacta?: boolean }) {
  const t = totalesPorZona(sesion.structure);
  const piscina = sesion.structure?.pool_length_m ?? null;
  const total = t.unidad === "m" && t.total > 0 ? t.total : (sesion.planned?.distance_m ?? 0);
  const n = largos(total, piscina);
  const datos = [piscina ? `Piscina ${piscina} m` : null, total > 0 ? metros(total) : null, n ? `${n} largos` : null].filter(Boolean);
  return (
    <div className={styles.prev} data-disciplina="natacion">
      {datos.length ? <p className={styles.datos}>{datos.join(" · ")}</p> : null}
      <PerfilDeZonas structure={sesion.structure} />
      {compacta ? null : (
        <>
          <TablaDeZonas sesion={sesion} metrica={null} />
          {sesion.bloques ? <EntrenoPorBloquesVista entreno={sesion.bloques} /> : null}
        </>
      )}
    </div>
  );
}

export function PrevisualizacionPorZonas({
  sesion,
  tipo,
  compacta = false,
}: {
  sesion: AthleteAssignment;
  tipo: "bici" | "carrera";
  compacta?: boolean;
}) {
  const t = totalesPorZona(sesion.structure);
  const total = t.unidad ? cantidadDeZona(t.total, t.unidad) : null;
  return (
    <div className={styles.prev} data-disciplina={tipo}>
      {total ? (
        <p className={styles.datos}>
          {total} {tipo === "bici" ? "por zonas de potencia" : "por zonas de ritmo"}
        </p>
      ) : null}
      <PerfilDeZonas structure={sesion.structure} />
      {compacta ? null : <TablaDeZonas sesion={sesion} metrica={metricaDelPorcentaje(tipo)} />}
    </div>
  );
}

export function PrevisualizacionDeFuerza({
  sesion,
  compacta = false,
  enlace = true,
}: {
  sesion: AthleteAssignment;
  compacta?: boolean;
  enlace?: boolean;
}) {
  const plan = planDeLaSesion(sesion.strength);
  if (plan.ejercicios.length === 0) return null;
  const hecha = sesion.status !== "planned";
  return (
    <div className={styles.prev} data-disciplina="fuerza">
      <p className={styles.datos}>
        {plan.ejercicios.length} ejercicios · {plan.totalSeries} series
      </p>
      {compacta ? null : (
        <ol className={styles.ejercicios}>
          {plan.ejercicios.map((e) => (
            <li key={e.indice} className={styles.ejercicio}>
              <span className={styles.ejercicioNombre}>
                {e.nombre}
                {e.principal ? <span className={styles.principal}>Principal</span> : null}
              </span>
              <span className={styles.ejercicioDosis}>
                {e.dosis}
                {e.carga ? ` · ${e.carga}` : ""}
              </span>
              {e.descanso ? <span className={styles.ejercicioDescanso}>desc. {e.descanso}</span> : null}
            </li>
          ))}
        </ol>
      )}
      {enlace && !hecha ? (
        <Link href={`/fuerza/${sesion.id}`} className={styles.empezar}>
          Empezar la fuerza guiada
        </Link>
      ) : null}
    </div>
  );
}

const NOMBRE: Record<"natacion" | "ciclismo" | "carrera", string> = {
  natacion: "Natación",
  ciclismo: "Bici",
  carrera: "Carrera",
};

/**
 * Un encadenado del día (bici seguida de carrera), en tramos por deporte.
 * Recibe TODAS las sesiones del día; si no hay encadenado, no pinta nada.
 */
export function PrevisualizacionDeTransicion<S extends SesionDelDia>({ sesiones }: { sesiones: readonly S[] }) {
  const tramos = tramosDeTransicion(sesiones);
  if (!tramos) return null;
  return (
    <div className={styles.prev} data-disciplina="transicion">
      <p className={styles.datos}>Encadenado · {tramos.map((t) => NOMBRE[t.deporte]).join(" → ")}</p>
      <div className={styles.tramos} role="img" aria-label={`Tramos: ${tramos.map((t) => NOMBRE[t.deporte]).join(", ")}`}>
        {tramos.map((t) => (
          <span key={t.sesion.id} className={styles.tramo} style={{ flexGrow: t.peso, background: disciplineColor(t.deporte) }} />
        ))}
      </div>
      <ul className={styles.zonas}>
        {tramos.map((t) => (
          <li key={t.sesion.id} className={styles.zona}>
            <span className={styles.punto} style={{ background: disciplineColor(t.deporte) }} aria-hidden />
            <span className={styles.zonaNombre}>{NOMBRE[t.deporte]}</span>
            <span className={styles.zonaRango}>{t.sesion.title}</span>
            {t.duracion ? <span className={styles.zonaCantidad}>{t.duracion}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

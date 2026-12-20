"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";

import { horasMinutos } from "@/lib/athlete/semana-del-calendario";
import {
  ESTADOS_CONTADOS,
  type EstadoContado,
  type MedidaDelPanel,
  type SemanaDelPanel,
} from "@/lib/athlete/panel-de-hoy";
import { formatNumber } from "@/lib/format";
import { COMPLIANCE_SWATCH } from "@/components/calendario/compliance";
import { DIA_LARGO, INICIALES } from "@/components/calendario/labels";
import { SelectorSegmentado } from "@/components/ui/selector-segmentado";
import { CambioDeContenido } from "@/components/layout/transiciones";
import { CifraAnimada } from "@/components/ui/cifra-animada";
import { cn } from "@/lib/utils";

import { AnilloDeLaSemana } from "./anillo-de-la-semana";
import { CabezaDeSeccion } from "./cabeza-de-seccion";
import styles from "./hoy.module.css";

/**
 * «Esta semana» del panel de Hoy (29-oct-2026, a la manera del «Weekly
 * snapshot» de TrainingPeaks): selector Tiempo / Distancia / TSS, lo hecho de
 * lo planificado en grande, una barra por día (planificado de fondo en gris,
 * hecho encima en tinta) y el cumplimiento contado con los puntos de estado
 * del calendario (`components/calendario/compliance.ts`).
 *
 * Las cifras llegan hechas (`semanaDelPanel`, que suma con `resumenDeLaSemana`,
 * la del calendario): aquí solo se elige la medida y se escala.
 *
 * Amanecer (2-nov-2026): una tarjeta de vidrio con el ANILLO de lo hecho de
 * lo previsto (`anillo-de-la-semana.tsx`) junto a la cifra.
 *
 * Movimiento (fases 2 y 4B): las barras crecen con el muelle al cargar y al
 * cambiar de medida (`hoy.module.css`, `.barraPlan`/`.barraHecho`: `scale`
 * con `@starting-style`, conservando la barra de cada día por su `key`); las
 * cifras «3:03 de 15:48 h» cuentan con `CifraAnimada` —con la medida como
 * clave: al pasar de Tiempo a Distancia cuentan desde cero, no desde las
 * horas—.
 */

const OPCIONES = [
  { id: "tiempo", etiqueta: "Tiempo" },
  { id: "distancia", etiqueta: "Distancia" },
  { id: "tss", etiqueta: "TSS" },
] as const satisfies ReadonlyArray<{ id: MedidaDelPanel; etiqueta: string }>;


/** Cómo se lee cada medida: la cifra y su unidad. */
const FORMATO: Record<
  MedidaDelPanel,
  { cifra: (v: number) => string; unidad: string; planificado: string; sinPlan: string }
> = {
  tiempo: { cifra: horasMinutos, unidad: "h", planificado: "h planificadas", sinPlan: "Sin tiempo planificado" },
  distancia: {
    cifra: (m) => {
      const km = m / 1000;
      return formatNumber(km, km >= 100 || Number.isInteger(km) ? 0 : 1);
    },
    unidad: "km",
    planificado: "km planificados",
    sinPlan: "Sin distancia planificada",
  },
  tss: {
    cifra: (v) => formatNumber(Math.round(v)),
    unidad: "TSS",
    planificado: "TSS planificado",
    sinPlan: "Sin TSS planificado",
  },
};

/** «cumplidos», «parciales»…: el rótulo del calendario, en plural y en minúscula. */
const PLURAL: Record<EstadoContado, string> = {
  ok: "cumplidos",
  partial: "parciales",
  off: "fuera de rango",
  missed: "no realizados",
  "sin-dato": "sin datos",
  hecho: "hechos",
  unplanned: "sin plan",
};

/** Los que salen siempre (aunque sean cero); el resto, solo si los hay. */
const SIEMPRE: readonly EstadoContado[] = ["ok", "partial", "missed", "unplanned"];

export function EstaSemana({ semana, rango }: { semana: SemanaDelPanel; rango: string }) {
  const [medida, setMedida] = useState<MedidaDelPanel>("tiempo");
  const f = FORMATO[medida];
  const plan = semana.plan[medida];
  const hecho = semana.hecho?.[medida] ?? null;
  const tssSinDato = medida === "tss" && semana.tssDesconocido;

  // Escala común a los siete días: el mayor de lo planificado y lo hecho.
  const tope = Math.max(
    1,
    ...semana.dias.map((d) => Math.max(d.plan[medida], d.hecho?.[medida] ?? 0)),
  );
  const vacia = plan === 0 && (hecho ?? 0) === 0;
  // Ningún día con barra en esta medida: el carril de 72 px se queda en las
  // letras (sin él quedaba un hueco vacío bajo «Sin tiempo planificado»).
  const sinBarras = semana.dias.every((d) => d.plan[medida] === 0 && !(d.hecho?.[medida] ?? 0));
  const sinNada =
    semana.plan.tiempo === 0 &&
    semana.plan.distancia === 0 &&
    (semana.hecho?.tiempo ?? 0) === 0 &&
    ESTADOS_CONTADOS.every((k) => semana.cumplimiento[k] === 0) &&
    semana.porHacer === 0;

  const cabeza = (
    <CabezaDeSeccion
      id="hoy-semana-titulo"
      titulo="Esta semana"
      sub={rango}
      enlace={{ href: "/calendario", texto: "Calendario" }}
    />
  );

  if (sinNada) {
    return (
      <section aria-labelledby="hoy-semana-titulo" data-tour="hoy-semana" className={cn("vidrio", styles.semana)}>
        {cabeza}
        <p className={styles.semanaVacia}>Sin sesiones esta semana</p>
      </section>
    );
  }

  // El anillo: lo hecho de lo previsto en la medida elegida. Sin dato de lo
  // hecho (o sin plan con el que compararlo), vacío.
  const proporcion = hecho == null || tssSinDato || plan === 0 ? null : hecho / plan;

  return (
    <section aria-labelledby="hoy-semana-titulo" data-tour="hoy-semana" className={cn("vidrio", styles.semana)}>
      {cabeza}
      <SelectorSegmentado
        opciones={OPCIONES}
        valor={medida}
        onCambio={setMedida}
        etiqueta="Medida de la semana"
        idPanel="hoy-semana"
        className={styles.semanaSelector}
      />

      {/* Estilo iPhone (20-dic-2026): fundido cruzado al cambiar de segmento. */}
      <CambioDeContenido clave={medida} nombre="hoy-semana-panel">
      <div
        role="tabpanel"
        id={`hoy-semana-${medida}`}
        aria-labelledby={`hoy-semana-tab-${medida}`}
        className={styles.semanaPanel}
      >
        <div className={styles.semanaResumen}>
          {/* Sin plan con el que comparar, el anillo no dice nada: solo la cifra. */}
          {plan > 0 || vacia ? <AnilloDeLaSemana proporcion={vacia ? null : proporcion} /> : null}
          <p className={styles.semanaCifra}>
            {vacia ? (
              <span className={styles.semanaDe}>{f.sinPlan}</span>
            ) : hecho == null ? (
              <>
                <span className={styles.semanaHecho}>
                  <CifraAnimada texto={f.cifra(plan)} clave={`plan-${medida}`} />
                </span>
                <span className={styles.semanaDe}> {f.planificado}</span>
              </>
            ) : (
              <>
                <span className={styles.semanaHecho}>
                  {tssSinDato ? "—" : <CifraAnimada texto={f.cifra(hecho)} clave={`hecho-${medida}`} />}
                </span>
                <span className={styles.semanaDe}>
                  {plan > 0 ? (
                    <>
                      {" de "}
                      <CifraAnimada texto={f.cifra(plan)} clave={`plan-${medida}`} />
                      {` ${f.unidad}`}
                    </>
                  ) : (
                    ` ${f.unidad}`
                  )}
                </span>
              </>
            )}
          </p>
        </div>

        <ol className={styles.barras} data-sin-barras={sinBarras || undefined}>
            {semana.dias.map((d, i) => {
              const p = d.plan[medida];
              const h = d.hecho?.[medida] ?? null;
              const sinDato = medida === "tss" && d.tssDesconocido;
              const dicho =
                h == null
                  ? p > 0
                    ? `${f.cifra(p)} ${f.planificado}`
                    : "sin nada planificado"
                  : sinDato
                    ? "sin dato de TSS"
                    : `${f.cifra(h)}${p > 0 ? ` de ${f.cifra(p)}` : ""} ${f.unidad}`;
              return (
                <li key={d.iso} className={styles.barraDia}>
                  <Link
                    href={`/calendario/dia/${d.iso}`}
                    transitionTypes={IR_AL_DETALLE}
                    className={`pulsable ${styles.barraEnlace}`}
                    aria-label={`${DIA_LARGO[i]}${d.esHoy ? ", hoy" : ""}: ${dicho}`}
                    data-hoy={d.esHoy || undefined}
                  >
                    <span className={styles.barraCarril} aria-hidden>
                      {/* El alto va como ESCALA (`--alto`, de 0 a 1) y no como
                          `height`: así crece con el muelle sin tocar el
                          layout cuando cambia la medida o llega lo hecho. */}
                      {p > 0 && (
                        <span className={styles.barraPlan} style={{ "--alto": p / tope } as CSSProperties} />
                      )}
                      {h != null && h > 0 && !sinDato && (
                        <span className={styles.barraHecho} style={{ "--alto": h / tope } as CSSProperties} />
                      )}
                    </span>
                    <span className={styles.barraLetra} aria-hidden>
                      {INICIALES[i]}
                    </span>
                  </Link>
                </li>
              );
            })}
        </ol>
      </div>
      </CambioDeContenido>

      <ul className={styles.cumplimiento} aria-label="Cumplimiento de la semana">
          {ESTADOS_CONTADOS.filter((k) => SIEMPRE.includes(k) || semana.cumplimiento[k] > 0).map((k) => (
            <li key={k} className={styles.cumplimientoItem}>
              <span
                className={styles.cumplimientoPunto}
                style={{ background: COMPLIANCE_SWATCH[k].color }}
                aria-hidden
              />
              <b>{semana.cumplimiento[k]}</b> {PLURAL[k]}
            </li>
        ))}
      </ul>
    </section>
  );
}

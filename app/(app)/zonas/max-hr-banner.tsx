"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";

import { Button } from "@/components/ui/button";
import { DISCIPLINE_META } from "@/lib/actividades/discipline";
import type { EstimacionMaxHr } from "@/lib/athlete/max-hr";
import type { UmbralHrEstimado } from "@/lib/athlete/threshold-hr";
import { applyEstimatedMaxHr, type SaveResult } from "./actions";
import z from "./zonas.module.css";

interface Props {
  estimacion: EstimacionMaxHr;
  maxHrActual: number | null;
  /** `null` si el atleta ya tiene un umbral guardado — no se pisa. */
  umbral: UmbralHrEstimado | null;
}

/**
 * 0.908 → «90,8 %». Con COMA: un «90.8%» se lee a inglés en una app que habla
 * español, y encima aquí va pegado a una cifra de latidos.
 */
function porcentajeEs(fraccion: number): string {
  return `${(Math.round(fraccion * 1000) / 10).toString().replace(".", ",")} %`;
}

/** «2026-06-12T18:30:00» → «12 jun». */
function diaCorto(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

/**
 * Ofrece el pulso máximo salido del histórico del atleta.
 *
 * El tono no es «hemos calculado esto»: es **«esto ya lo has hecho»**. El
 * número no sale de una fórmula por edad sino de sesiones suyas, con fecha, y
 * puede ir a mirarlas. Por eso el respaldo se enseña siempre y no detrás de un
 * desplegable — es lo que separa esto de un dato inventado.
 *
 * Y el umbral se presenta explícitamente como ESTIMACIÓN con su margen. Es una
 * media de 165 corredores, no una medición suya.
 */
export function MaxHrBanner({ estimacion, maxHrActual, umbral }: Props) {
  const [descartado, setDescartado] = useState(false);
  const [resultado, setResultado] = useState<SaveResult | null>(null);
  const [pendiente, startTransition] = useTransition();

  if (descartado) return null;

  if (resultado?.ok === true) {
    return (
      <div className={z.aviso} role="status">
        <Icon name="hecho" className={z.avisoIcono} style={{ background: "var(--sq-verde)" }} aria-hidden />
        <p className={z.avisoTexto} style={{ marginTop: 5 }}>
          Guardado: pulso máximo {estimacion.lpm} lpm
          {umbral ? ` y umbral ${umbral.lpm} lpm` : ""}.{" "}
          {resultado.tssUpdated > 0
            ? `Se ha recalculado la carga de ${resultado.tssUpdated} actividades.`
            : "Sin cambios en la carga."}
        </p>
      </div>
    );
  }

  const disciplina = DISCIPLINE_META[estimacion.disciplina].label.toLowerCase();

  // Con la base de iPhone (23-dic-2026): una tarjeta lisa del kit de Ajustes,
  // con el cuadrado rojo del pulso (el mismo de la fila «Zonas y umbrales»).
  // Sin fondo tintado: el icono dice de qué métrica se habla.
  return (
    <div className={z.aviso}>
      <Icon name="pulso" className={z.avisoIcono} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={z.avisoTitulo}>Tus entrenos dicen que tu pulso máximo es {estimacion.lpm} lpm</p>

        <p className={z.avisoTexto}>
          {maxHrActual && maxHrActual > 0 ? `Tienes guardado ${maxHrActual} lpm. ` : ""}
          Sale de tus sesiones de {disciplina} del último año, no de una fórmula por edad.
        </p>

        {/* El respaldo, siempre a la vista: son SUS sesiones, con fecha. */}
        <ul className={z.avisoLecturas}>
          {estimacion.respaldo.map((r, i) => (
            <li key={`${r.fecha}-${i}`}>
              <b>{r.lpm}</b> el {diaCorto(r.fecha)}
            </li>
          ))}
        </ul>

        {/* Se dice que se ha descartado el pico y por qué. Esconder la
            decisión sería presentar un número más limpio de lo que es. */}
        {estimacion.saltoDescartado >= 5 && (
          <p className={z.avisoTexto} style={{ marginTop: 6 }}>
            Hemos dejado fuera una lectura {estimacion.saltoDescartado} lpm más alta: una sola medición suelta
            suele ser la correa, no tu corazón.
          </p>
        )}

        {umbral && (
          <div className={z.avisoUmbral}>
            <p className={z.avisoTitulo}>
              Y tu pulso de umbral rondaría {umbral.lpm} lpm
              <span className="font-normal text-[color:var(--color-fg-subtle)]"> (± {umbral.margenLpm})</span>
            </p>
            <p className={z.avisoTexto}>
              Es una <strong>estimación</strong>, no una medida: el {porcentajeEs(umbral.porcentajeLt2)} de tu
              máximo, según un estudio de 165 corredores populares. Tu entrenador lo afinará viéndote entrenar.
              {umbral.sexoUsado === "desconocido" && <> Y afinaría más si nos dices tu sexo: en mujeres cae más alto.</>}
            </p>
          </div>
        )}

        {resultado?.ok === false && (
          <p role="alert" className={z.avisoTexto} style={{ marginTop: 8, color: "var(--color-danger-text)" }}>
            {resultado.error}
          </p>
        )}

        <div className={z.avisoBotones}>
          <Button
            type="button"
            variant="brand"
            size="sm"
            disabled={pendiente}
            loading={pendiente}
            onClick={() => {
              startTransition(async () => {
                setResultado(await applyEstimatedMaxHr(estimacion.lpm, umbral?.lpm ?? null));
              });
            }}
          >
            {umbral ? "Guardar los dos" : `Guardar ${estimacion.lpm} lpm`}
          </Button>

          {/* Guardar solo el máximo tiene sentido: es un dato MEDIDO. El
              umbral es una media de población y el atleta puede no quererla. */}
          {umbral && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pendiente}
              onClick={() => {
                startTransition(async () => {
                  setResultado(await applyEstimatedMaxHr(estimacion.lpm, null));
                });
              }}
            >
              Solo el máximo
            </Button>
          )}

          <Button type="button" variant="ghost" size="sm" onClick={() => setDescartado(true)} disabled={pendiente}>
            Ahora no
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Solo el pulso de umbral, cuando el máximo guardado se queda como está
 * (lo visto en los entrenos no lo supera) y falta el de umbral. Se estima
 * desde el máximo GUARDADO y se guarda con él tal cual: la acción es la misma
 * de arriba y el máximo no cambia.
 */
export function UmbralHrBanner({ maxHrGuardado, umbral }: { maxHrGuardado: number; umbral: UmbralHrEstimado }) {
  const [descartado, setDescartado] = useState(false);
  const [resultado, setResultado] = useState<SaveResult | null>(null);
  const [pendiente, startTransition] = useTransition();

  if (descartado) return null;

  if (resultado?.ok === true) {
    return (
      <div className={z.aviso} role="status">
        <Icon name="hecho" className={z.avisoIcono} style={{ background: "var(--sq-verde)" }} aria-hidden />
        <p className={z.avisoTexto} style={{ marginTop: 5 }}>
          Guardado: pulso de umbral {umbral.lpm}&nbsp;lpm.{" "}
          {resultado.tssUpdated > 0
            ? `Se ha recalculado la carga de ${resultado.tssUpdated} actividades.`
            : "Sin cambios en la carga."}
        </p>
      </div>
    );
  }

  return (
    <div className={z.aviso}>
      <Icon name="pulso" className={z.avisoIcono} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={z.avisoTitulo}>
          Tu pulso de umbral rondaría {umbral.lpm}&nbsp;lpm
          <span className="font-normal text-[color:var(--color-fg-subtle)]"> (± {umbral.margenLpm})</span>
        </p>
        <p className={z.avisoTexto}>
          Es una <strong>estimación</strong>, no una medida: el {porcentajeEs(umbral.porcentajeLt2)} de tu pulso
          máximo guardado ({maxHrGuardado}&nbsp;lpm), según un estudio de 165 corredores populares. Tu entrenador lo
          afinará viéndote entrenar.
          {umbral.sexoUsado === "desconocido" && <> Y afinaría más si nos dices tu sexo: en mujeres cae más alto.</>}
        </p>

        {resultado?.ok === false && (
          <p role="alert" className={z.avisoTexto} style={{ marginTop: 8, color: "var(--color-danger-text)" }}>
            {resultado.error}
          </p>
        )}

        <div className={z.avisoBotones}>
          <Button
            type="button"
            variant="brand"
            size="sm"
            disabled={pendiente}
            loading={pendiente}
            onClick={() => {
              startTransition(async () => {
                setResultado(await applyEstimatedMaxHr(maxHrGuardado, umbral.lpm));
              });
            }}
          >
            Guardar {umbral.lpm}&nbsp;lpm
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDescartado(true)} disabled={pendiente}>
            Ahora no
          </Button>
        </div>
      </div>
    </div>
  );
}

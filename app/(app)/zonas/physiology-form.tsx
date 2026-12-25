"use client";

import { LIMITE_RITMO } from "@/lib/athlete/limites";
import { useActionState, useState, useTransition } from "react";

import { conDosPuntos } from "./ritmo";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GuardarEnLaBarra } from "@/components/cuenta/accion-de-barra";
import {
  GrupoDeAjustes,
  piezasDeFila as f,
  piezasDeFormulario as c,
  aLaVista,
} from "@/components/cuenta/lista-de-ajustes";
import s from "@/components/cuenta/ajustes.module.css";
import { RANGOS } from "@/lib/athlete/rangos-fisiologicos";
import { retirarPropuestaDeUmbral, saveAthletePhysiology, type SaveResult } from "./actions";
import z from "./zonas.module.css";

/** El `id` del formulario: el «Guardar» de la barra de arriba lo envía. */
const FORMULARIO = "umbrales";

function formatSecondsToMmSs(secs: number | null): string {
  if (secs == null || !Number.isFinite(secs)) return "";
  const m = Math.floor(secs / 60);
  const s = Math.round(secs - m * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Lo que el formulario enseña al abrirse. FTP, ritmo y CSS son el umbral
 * VIGENTE —el que le prescribe su entrenador, el de sus zonas—; la FC es la
 * suya, de `athlete_physiology`.
 */
export interface PhysiologyInitial {
  ftp_watts: number | null;
  threshold_hr: number | null;
  max_hr: number | null;
  threshold_pace_s_per_km: number | null;
  css_swim_s_per_100m: number | null;
}

/** Una propuesta de umbral que el entrenador aún no ha resuelto. */
export interface PropuestaPendiente {
  disciplineId: number;
  paceSeconds: number | null;
  cyclingDecimal: number | null;
  proposedAt: string;
}

const NOMBRE_PROPUESTA: Record<string, string> = {
  natacion: "CSS",
  carrera: "ritmo umbral",
  ciclismo: "FTP",
};

/** "FTP 193 W (2,66 W/kg)" · "ritmo umbral 3:40 /km" · "CSS 1:10 /100m". */
function describirPendiente(
  p: PropuestaPendiente,
  bodyWeightKg: number | null,
): string | null {
  switch (p.disciplineId) {
    case 1:
      return p.paceSeconds != null ? `CSS ${formatSecondsToMmSs(p.paceSeconds)} /100m` : null;
    case 3:
      return p.paceSeconds != null ? `ritmo umbral ${formatSecondsToMmSs(p.paceSeconds)} /km` : null;
    case 2: {
      if (p.cyclingDecimal == null) return null;
      const wkg = p.cyclingDecimal.toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return bodyWeightKg != null
        ? `FTP ${Math.round(p.cyclingDecimal * bodyWeightKg)} W (${wkg} W/kg)`
        : `FTP ${wkg} W/kg`;
    }
    default:
      return null;
  }
}

export function PhysiologyForm({
  initial,
  pendientes,
  bodyWeightKg,
  entrenador,
}: {
  initial: PhysiologyInitial;
  /** `null` = no se han podido leer. */
  pendientes: PropuestaPendiente[] | null;
  bodyWeightKg: number | null;
  /** El nombre de su entrenador, si se sabe: lo dice el pie del primer grupo. */
  entrenador?: string | null;
}) {
  const [state, formAction, guardando] = useActionState<SaveResult | null, FormData>(
    saveAthletePhysiology,
    null,
  );
  const [retirando, retirar] = useTransition();
  const [errorRetirar, setErrorRetirar] = useState<string | null>(null);
  // «Tocado» mientras no llegue otra respuesta del servidor: se apunta CON qué
  // respuesta se tocó, y al cambiar esta (se ha guardado) deja de estarlo solo.
  const [tocadoCon, setTocadoCon] = useState<SaveResult | null | undefined>(undefined);
  const tocado = tocadoCon !== undefined && tocadoCon === state;
  const filasPendientes = (pendientes ?? [])
    .map((p) => ({ id: p.disciplineId, texto: describirPendiente(p, bodyWeightKg) }))
    .filter((t): t is { id: number; texto: string } => t.texto != null);
  const hayRespuesta = state != null;

  return (
    <form id={FORMULARIO} action={formAction} onInput={() => setTocadoCon(state)} className="contents">
      {/* «Guardar», arriba a la derecha como en iOS: con el teclado abierto el
          botón del pie queda debajo; este no se tapa nunca. Gris hasta que se
          toca un campo. */}
      <GuardarEnLaBarra form={FORMULARIO} guardando={guardando} desactivado={!tocado} />

      {/* Dos grupos, como en la maqueta: lo que fija el entrenador (y aquí
          solo se le PROPONE) y el pulso, que es del atleta. Cada fila: el
          nombre a la izquierda y el campo, sin caja, con su unidad a la
          derecha. */}
      <GrupoDeAjustes
        id="umbrales-entrenador"
        titulo="Los fija tu entrenador"
        pie={`Puedes proponerle otro: tus zonas cambian cuando ${entrenador ?? "tu entrenador"} lo acepte.`}
      >
        <FilaDeUmbral
          name="ftp_watts"
          etiqueta="FTP"
          deporte="Ciclismo"
          tipo="numero"
          defaultValue={initial.ftp_watts != null ? String(initial.ftp_watts) : ""}
          placeholder="Añadir"
          unidad="W"
          rango={RANGOS.ftpWatts}
        />
        <FilaDeUmbral
          name="threshold_pace"
          etiqueta="Ritmo umbral"
          deporte="Carrera"
          tipo="ritmo"
          defaultValue={formatSecondsToMmSs(initial.threshold_pace_s_per_km)}
          unidad="/km"
        />
        <FilaDeUmbral
          name="css_swim"
          etiqueta="CSS"
          deporte="Natación"
          tipo="ritmo"
          defaultValue={formatSecondsToMmSs(initial.css_swim_s_per_100m)}
          unidad="/100 m"
        />
      </GrupoDeAjustes>

      {pendientes === null && (
        <p className={cn(s.pie, "text-[color:var(--color-warning-text)]!")}>
          No hemos podido comprobar si tienes propuestas pendientes con tu entrenador.
        </p>
      )}
      {filasPendientes.length > 0 && (
        <GrupoDeAjustes
          id="umbrales-pendientes"
          titulo="Pendiente de que lo revise"
          pie={errorRetirar ? <span role="alert" className="text-[color:var(--color-danger-text)]">{errorRetirar}</span> : undefined}
        >
          {filasPendientes.map((p) => (
            <div key={p.id} className={s.fila}>
              <span className={f.texto}>
                <span className={f.titulo}>{p.texto}</span>
              </span>
              <button
                type="button"
                disabled={retirando}
                onClick={() =>
                  retirar(async () => {
                    const r = await retirarPropuestaDeUmbral(p.id);
                    setErrorRetirar(r.ok ? null : r.error);
                  })
                }
                className={cn(z.retirar, "pulsable")}
              >
                Retirar
              </button>
            </div>
          ))}
        </GrupoDeAjustes>
      )}

      <GrupoDeAjustes id="umbrales-pulso" titulo="Tu pulso">
        <FilaDeUmbral
          name="threshold_hr"
          etiqueta="FC umbral"
          deporte="La que aguantas una hora"
          tipo="numero"
          defaultValue={initial.threshold_hr != null ? String(initial.threshold_hr) : ""}
          placeholder="Añadir"
          unidad="lpm"
          rango={RANGOS.fcUmbral}
        />
        <FilaDeUmbral
          name="max_hr"
          etiqueta="FC máxima"
          deporte="La más alta que has visto"
          tipo="numero"
          defaultValue={initial.max_hr != null ? String(initial.max_hr) : ""}
          placeholder="Añadir"
          unidad="lpm"
          rango={RANGOS.fcMaxima}
        />
      </GrupoDeAjustes>

      {/* El pie: el botón y lo que ha pasado. En el móvil el botón solo sale
          al tocar un campo o al llegar una respuesta (`zonas.module.css`). */}
      <div className={cn(c.acciones, z.pie)} data-quieto={tocado || guardando || hayRespuesta ? undefined : ""}>
        <Button
          type="submit"
          variant="brand"
          size="lg"
          loading={guardando}
          className={cn("w-full lg:w-auto", !tocado && !guardando && "max-lg:hidden")}
        >
          {guardando ? "Guardando…" : "Guardar"}
        </Button>
        <div className={z.avisos}>
          {state?.ok === true && state.blocked === 0 && (
            <p ref={aLaVista} role="status" className={c.estado} data-tono="hecho">
              {resumenGuardado(state)}
            </p>
          )}
          {state?.ok === true &&
            state.avisos.map((aviso) => (
              <p key={aviso} role="status" className={c.estado} data-tono="aviso">
                {aviso}
              </p>
            ))}
          {/* Guardar los umbrales y recalcular el TSS son dos cosas distintas.
              Si la escritura del TSS se queda a cero se dice, con su tono
              propio: lo primero sí funcionó, lo segundo no, y no es culpa de
              los datos del atleta. */}
          {state?.ok === true && state.blocked > 0 && (
            <p ref={aLaVista} role="status" className={c.estado} data-tono="aviso">
              Frecuencia cardiaca guardada, pero el TSS no se pudo escribir en {state.blocked}{" "}
              {state.blocked === 1 ? "actividad" : "actividades"}. Es un problema de permisos de la aplicación, no
              de tus datos: avisa a tu entrenador.
            </p>
          )}
          {state?.ok === false && (
            <p ref={aLaVista} role="alert" className={c.estado} data-tono="error">
              {state.error}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

/** Qué pasó en el guardado, en una frase. */
function resumenGuardado(state: Extract<SaveResult, { ok: true }>): string {
  const partes: string[] = [];
  if (state.propuestas.length > 0) {
    partes.push(
      `Enviado a tu entrenador: ${state.propuestas.map((c) => NOMBRE_PROPUESTA[c] ?? c).join(", ")}. Tus zonas cambiarán cuando lo adopte`,
    );
  }
  if (state.tssRecalculado) {
    partes.push(
      `Frecuencia cardiaca guardada y TSS recalculado: ${state.tssUpdated} actualizadas${
        state.unscored > 0 ? ` · ${state.unscored} sin base de cálculo` : ""
      }`,
    );
  }
  if (partes.length === 0) return "No había nada nuevo que guardar.";
  return `${partes.join(". ")}.`;
}

/**
 * Una fila: nombre y deporte a la izquierda, el campo sin caja con su unidad a
 * la derecha. Toda la fila es la etiqueta del campo: tocarla en cualquier
 * parte lo enfoca. El `id` es la diana de los enlaces «Añadir mi FTP» de las
 * zonas vacías (`zones-table.tsx`).
 */
function FilaDeUmbral({
  name,
  etiqueta,
  deporte,
  tipo,
  defaultValue,
  placeholder,
  unidad,
  rango,
}: {
  rango?: { min: number; max: number };
  name: string;
  etiqueta: string;
  deporte: string;
  tipo: "numero" | "ritmo";
  defaultValue: string;
  placeholder?: string;
  unidad: string;
}) {
  return (
    <label className={cn(s.fila, "cursor-text")}>
      <span className={f.texto}>
        <span className={f.titulo}>{etiqueta}</span>
        <span className={f.detalle}>{deporte}</span>
      </span>
      {/* Vacío, enseña «Añadir» y esconde la unidad: «lpm» sola en gris
          parecía un valor. */}
      <input
        id={name}
        name={name}
        defaultValue={defaultValue}
        autoComplete="off"
        enterKeyHint="done"
        {...(tipo === "numero"
          ? { type: "number", inputMode: "numeric" as const, step: "1", min: String(rango?.min ?? 0), ...(rango ? { max: String(rango.max) } : {}), placeholder }
          : {
              type: "text",
              inputMode: "numeric" as const,
              pattern: "[0-9]{1,2}:[0-9]{2}",
              placeholder: "mm:ss",
              maxLength: LIMITE_RITMO,
              onInput: (e: React.FormEvent<HTMLInputElement>) => {
                const campo = e.currentTarget;
                const puesto = conDosPuntos(campo.value);
                if (puesto !== campo.value) campo.value = puesto;
              },
            })}
        className={cn(c.campo, c.cifra, z.campoCorto, "peer")}
      />
      <span className={cn(c.unidad, z.unidadCorta, tipo === "numero" && "peer-placeholder-shown:hidden")}>{unidad}</span>
    </label>
  );
}
